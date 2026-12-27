// Every fact about the shop, in one place. Do not restate these elsewhere.

export const NAME = "Val's Elegant Barbershop";
export const PHONE = "(516) 399-2220";
export const TEL = "tel:+15163992220";
export const ADDRESS = "8 Main St, Roslyn, NY 11576";
export const MAPS_URL = "https://share.google/UdcSv1yE5dZ348ZHF";

export type DayHours = { open: number; close: number } | null;
// Sunday-first (0 = Sun … 6 = Sat), 24h clock, Eastern time.
export type WeekHours = [DayHours, DayHours, DayHours, DayHours, DayHours, DayHours, DayHours];

export const HOURS: WeekHours = [
  { open: 9, close: 18 }, // Sun
  { open: 9, close: 19 }, // Mon
  { open: 9, close: 19 }, // Tue
  { open: 9, close: 19 }, // Wed
  { open: 9, close: 20 }, // Thu
  { open: 9, close: 19 }, // Fri
  null, // Sat, closed
];

export const PRICES = [
  { name: "Men's Haircut", price: "$33", note: "Scissor or clipper, cut to how you actually wear it." },
  { name: "Haircut & Beard Trim", price: "$40", note: "The full cut, then the beard shaped to match." },
  { name: "Kid's Haircut (Under 12)", price: "$28", note: "Patient hands, no rush. First cuts welcome." },
  { name: "Senior Citizen's Haircut", price: "$28", note: "The same haircut, five dollars off." },
  { name: "Royal Hot Towel Shave", price: "$33", note: "Straight razor, hot towels, the full ritual." },
  { name: "Beard Trim & Hot Shave", price: "$33", note: "Beard shaped, then cheeks and neck shaved clean." },
  { name: "Beard Trim", price: "$15", note: "A quick shape on the beard. In and out." },
  { name: "Shape-up", price: "$15", note: "Lines cleaned up between cuts. Ten minutes." },
  { name: "Cut, Shampoo & Style", price: "$35", note: "Washed, cut, and styled before you leave the chair." },
];

// `chair` is the position counting back from the front door (1 to 4). It is
// used to place each barber on the map and is never shown to visitors.
export const BARBERS = [
  { chair: 1, name: "Val", note: "First chair inside the door. Runs the shop, cuts every day." },
  { chair: 3, name: "Vlad", note: "Runs the shop, cuts every day." },
  { chair: 4, name: "Rafael", note: "Last chair at the back. Val and Vlad's dad, still behind the chair." },
] as const;

export const FAQ = [
  {
    q: "Do I need an appointment?",
    a: "No, walk-ins are always welcome. We don't take appointments online, so if you'd rather have a chair held for you, give the shop a call at (516) 399-2220.",
  },
  {
    q: "What are your hours?",
    a: "We're open Monday through Wednesday and Friday from 9am to 7pm, Thursday until 8pm, and Sunday from 9am to 6pm. We're closed Saturdays.",
  },
  {
    q: "Do you cut kids' hair?",
    a: "We do, and we're good at it. Kids under 12 are $28, and plenty of our regulars have been bringing their kids in for years.",
  },
  {
    q: "How much is a cut?",
    a: "A men's haircut is $33. Haircut and beard trim is $40, kids under 12 and seniors are $28, the royal hot towel shave is $33, and a beard trim or shape-up is $15. The full list is above.",
  },
  { q: "Cash or card?", a: "Cash only." },
];
