// One site, two invitations. "/" is the feast at the bride's home and "/non"
// the party at the groom's: the same garden, but the groom's grows blue and the
// name of whoever is hosting comes first.
export const homeOf = (path = "") => (/^\/non(?![\w-])/.test(path) ? "non" : "may");
export const HOME = homeOf(globalThis.location?.pathname);
export const BLUE = HOME === "non";

// The pictures that exist twice (scripts/garden/render.mjs, PAL=blue)
const FLOWERS =
  /\/garden\/((?:m\/)?(?:corner-[abc]|hang-[ab]|meadow-back|gate|frame-front|day-back|day-front|vine|liner|seal|sprig|heart|wing-2|petal-\d|bloom-\d\d)\.webp)/g;
const plantBlue = (text) => text.replace(FLOWERS, "/garden/blue/$1");
export const garden = (url) => (BLUE ? plantBlue(url) : url);

// What each guest has already done is remembered per invitation
export const own = (key) => (BLUE ? `${key}_non` : key);

// The page as it leaves the server, so a phone never fetches the pink flowers
// or shows a pink loader first (styles/components/blue.css does the rest)
const INKS = {
  "#f8dedb": "#dce8f4",
  "#fff3ec": "#f9fcfe",
  "#f6d9d8": "#d2e2f2",
  "#8d3a57": "#2b4f86",
  "#a5655b": "#4a6b98",
  "#7a5a66": "#4d6484",
  "#eccfd2": "#c6d8ea",
  "May &amp; Non": "Non &amp; May",
  "ในวันของเรา": "ในบ้านของเรา",
};
export const dressPage = (html, home) =>
  home === "non"
    ? Object.entries(INKS)
        .reduce((h, [from, to]) => h.replaceAll(from, to), plantBlue(html))
        .replace("<html ", '<html data-home="non" ')
    : html;
