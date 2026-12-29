// Where bookings are kept: two tables in Supabase (see supabase/barber.sql),
// reached with a login that can touch nothing else. On a developer's machine
// with no database set, a file in .data/ instead.
import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { addDays, emptyData, todayAtShop, type Booking, type ShopData } from "./schedule";

// Preview deployments keep their own book, so trying things never touches real bookings.
const ENV = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production" ? "preview" : "production";
const KEEP_DAYS = 60; // older bookings are dropped

const URL_ = process.env.BARBER_DATABASE_URL?.trim();
export const storageReady = () => Boolean(URL_) || !process.env.VERCEL;

let client: postgres.Sql | undefined;
const db = () =>
  (client ??= postgres(URL_!, {
    prepare: false, // required by Supabase's transaction pooler
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(URL_!) ? false : "require",
  }));

async function load(sql: postgres.Sql | postgres.TransactionSql): Promise<ShopData> {
  const oldest = addDays(todayAtShop().date, -KEEP_DAYS);
  const bookings = await sql`
    select id, date::text as date, time, barber, name, phone, created_at, source
    from barber.bookings where env = ${ENV} and date >= ${oldest}`;
  const blocked = await sql`
    select date::text as date, barber, time from barber.blocks
    where env = ${ENV} and date >= ${oldest} order by time`;
  const data = emptyData();
  data.bookings = bookings.map((b) => ({
    id: b.id,
    date: b.date,
    time: b.time,
    barber: b.barber,
    name: b.name,
    phone: b.phone,
    createdAt: Number(b.created_at),
    source: b.source,
  }));
  for (const { date, barber, time } of blocked) ((data.blocks[date] ??= {})[barber] ??= []).push(time);
  return data;
}

const blockKeys = (data: ShopData) =>
  new Set(
    Object.entries(data.blocks).flatMap(([date, day]) =>
      Object.entries(day).flatMap(([barber, times]) => times.map((time) => `${date}|${barber}|${time}`)),
    ),
  );

/** Writes only what `change` added, took away or replaced. */
async function save(sql: postgres.TransactionSql, before: { bookings: Booking[]; blocks: Set<string> }, data: ShopData) {
  // A changed booking is a new object: its old row goes, then it is put back.
  const kept = new Set(data.bookings);
  const had = new Set(before.bookings);
  for (const b of before.bookings) {
    if (!kept.has(b)) await sql`delete from barber.bookings where env = ${ENV} and id = ${b.id}`;
  }
  for (const b of data.bookings) {
    if (had.has(b)) continue;
    await sql`
      insert into barber.bookings (id, env, date, time, barber, name, phone, created_at, source)
      values (${b.id}, ${ENV}, ${b.date}, ${b.time}, ${b.barber}, ${b.name}, ${b.phone}, ${b.createdAt}, ${b.source})`;
  }
  const after = blockKeys(data);
  for (const key of before.blocks) {
    if (after.has(key)) continue;
    const [date, barber, time] = key.split("|");
    await sql`delete from barber.blocks where env = ${ENV} and date = ${date} and barber = ${barber} and time = ${Number(time)}`;
  }
  for (const key of after) {
    if (before.blocks.has(key)) continue;
    const [date, barber, time] = key.split("|");
    await sql`insert into barber.blocks (env, date, barber, time) values (${ENV}, ${date}, ${barber}, ${Number(time)})`;
  }
}

// ── Developer's machine ────────────────────────────────────────────────────
const localFile = () => path.join(process.cwd(), ".data", "bookings.json");

async function readLocal(): Promise<ShopData> {
  try {
    return JSON.parse(await readFile(localFile(), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyData();
    throw error;
  }
}

let localQueue: Promise<unknown> = Promise.resolve();

function mutateLocal<T>(change: (data: ShopData) => T): Promise<T> {
  const job = localQueue.then(async () => {
    const data = await readLocal();
    const result = change(data);
    const temp = `${localFile()}.tmp`;
    await mkdir(path.dirname(localFile()), { recursive: true });
    await writeFile(temp, JSON.stringify(data));
    await rename(temp, localFile());
    return result;
  });
  localQueue = job.catch(() => {});
  return job;
}

// ── What the rest of the app uses ──────────────────────────────────────────
export async function readData(): Promise<ShopData> {
  if (!storageReady()) throw new Error("BARBER_DATABASE_URL is not set.");
  return URL_ ? load(db()) : readLocal();
}

/**
 * Read, change, save, one at a time: a second save waits for the first, so a
 * time can never be booked twice. `change` may throw to stop without saving.
 */
export async function mutate<T>(change: (data: ShopData) => T): Promise<T> {
  if (!storageReady()) throw new Error("BARBER_DATABASE_URL is not set.");
  if (!URL_) return mutateLocal(change);
  const result = await db().begin(async (sql) => {
    await sql`select pg_advisory_xact_lock(hashtext('barber.book'))`;
    const data = await load(sql);
    const before = { bookings: [...data.bookings], blocks: blockKeys(data) };
    const value = change(data);
    await save(sql, before, data);
    await sql`delete from barber.bookings where env = ${ENV} and date < ${addDays(todayAtShop().date, -KEEP_DAYS)}`;
    await sql`delete from barber.blocks where env = ${ENV} and date < ${addDays(todayAtShop().date, -KEEP_DAYS)}`;
    return { value };
  });
  return result.value as T;
}
