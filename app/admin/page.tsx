import type { Metadata, Viewport } from "next";
import { isSignedIn, passwordSet } from "@/lib/booking/auth";
import { Login } from "./Login";
import { ShopScreen } from "./ShopScreen";
import "./admin.css";

export const metadata: Metadata = {
  title: "Shop screen — Val's",
  robots: { index: false, follow: false },
  // Added to the iPad home screen, it opens without Safari's bars.
  appleWebApp: { capable: true, title: "Val's Book" },
};

export const viewport: Viewport = { themeColor: "#1e140d" };

// Depends on the sign-in cookie, so it is never prebuilt.
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (await isSignedIn()) return <ShopScreen />;
  return <Login ready={passwordSet()} />;
}
