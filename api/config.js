// The settings sheet takes about two seconds to answer. Vercel's cache keeps the last
// answer given here and asks again behind the guest's back, so nobody waits for it.
// An old answer does no harm: every page checks with the sheet itself (src/js/config.js)
import { SHEET_URL } from "../src/js/config.js";

export async function fetchSheet(ms) {
  const res = await fetch(`${SHEET_URL}?type=config`, { redirect: "follow", signal: AbortSignal.timeout(ms) });
  const data = await res.json();
  if (!res.ok || !data || typeof data !== "object" || Array.isArray(data)) throw new Error("not the settings");
  return data;
}

export default async function handler(req, res) {
  try {
    const data = await fetchSheet(9000);
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=31536000");
    res.status(200).json(data);
  } catch {
    res.status(502).end(); // errors are never cached
  }
}
