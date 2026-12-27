// Where bookings are kept: one JSON file in a private Vercel Blob store.
// On a developer's machine with no store set up, a file in .data/ instead.
import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { revalidateTag, unstable_cache } from "next/cache";
import { after } from "next/server";
import { addDays, emptyData, todayAtShop, type ShopData } from "./schedule";

const TAG = "shop-data";
// Preview deployments get their own file, so trying things never touches real bookings.
const FILE = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production" ? "bookings-preview.json" : "bookings.json";
const KEEP_DAYS = 60; // older bookings are dropped

const hasBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
export const storageReady = () => hasBlob() || !process.env.VERCEL;

type Snapshot = { data: ShopData; etag: string | null };

const localFile = () => path.join(process.cwd(), ".data", FILE);
const hash = (text: string) => createHash("sha1").update(text).digest("hex");

async function readLocal(): Promise<Snapshot> {
  try {
    const text = await readFile(localFile(), "utf8");
    return { data: JSON.parse(text), etag: hash(text) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { data: emptyData(), etag: null };
    throw error;
  }
}

/** Straight from storage, never a cached copy. Every change starts here. */
async function readFresh(): Promise<Snapshot> {
  if (!storageReady()) throw new Error("No Blob store is connected.");
  if (!hasBlob()) return readLocal();
  const found = await get(FILE, { access: "private", useCache: false });
  if (!found || found.statusCode !== 200) return { data: emptyData(), etag: null };
  const data = (await new Response(found.stream).json()) as ShopData;
  return { data, etag: found.blob.etag.replace(/^W\//, "") };
}

class Conflict extends Error {}

let localQueue: Promise<unknown> = Promise.resolve();

/** Saves only if nobody else saved since `etag` was read. */
async function write(data: ShopData, etag: string | null): Promise<void> {
  const text = JSON.stringify(data);
  if (!hasBlob()) {
    const job = localQueue.then(async () => {
      if ((await readLocal()).etag !== etag) throw new Conflict();
      await mkdir(path.dirname(localFile()), { recursive: true });
      await writeFile(`${localFile()}.tmp`, text);
      await rename(`${localFile()}.tmp`, localFile());
    });
    localQueue = job.catch(() => {});
    return job;
  }
  try {
    await put(FILE, text, {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      cacheControlMaxAge: 60,
      ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
    });
  } catch (error) {
    // With no etag, a failure means someone else created the file first.
    if (error instanceof BlobPreconditionFailedError || !etag) throw new Conflict(String(error));
    throw error;
  }
}

/**
 * Cached copy for screens. The shop screen asks every few seconds, and a Blob
 * store only allows so many reads a month, so storage is read after a change
 * (and every ten minutes as a safety net), not on every ask.
 */
export const readData = unstable_cache(async () => (await readFresh()).data, [TAG, FILE], {
  tags: [TAG],
  revalidate: 600,
});

/**
 * Read, change, save. If two people save at once the second one starts over
 * with the new data, so a time can never be booked twice. `change` may throw to
 * stop without saving.
 */
export async function mutate<T>(change: (data: ShopData) => T): Promise<T> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, etag } = await readFresh();
    const result = change(data);
    prune(data);
    try {
      await write(data, etag);
    } catch (error) {
      if (!(error instanceof Conflict)) throw error;
      await new Promise((r) => setTimeout(r, 100 + Math.random() * 200 * (attempt + 1)));
      continue;
    }
    revalidateTag(TAG, { expire: 0 });
    // Once more shortly after, in case a screen cached the old copy mid-save.
    after(async () => {
      await new Promise((r) => setTimeout(r, 1500));
      revalidateTag(TAG, { expire: 0 });
    });
    return result;
  }
  throw new Error("The book is busy. Please try again.");
}

function prune(data: ShopData) {
  const oldest = addDays(todayAtShop().date, -KEEP_DAYS);
  data.bookings = data.bookings.filter((b) => b.date >= oldest);
  for (const date of Object.keys(data.blocks)) if (date < oldest) delete data.blocks[date];
}
