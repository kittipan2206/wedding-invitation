// The picture cards, drawn with HTML and CSS (cards.html) and photographed by
// render.mjs. data-k marks a word that src/js/card-themes.js writes on the
// finished picture: it is measured here, then hidden.
import { CONFIG_DEFAULTS, validateConfig } from "/src/js/config.js";
import { THEMES, cardText } from "/src/js/card-themes.js";
import { qrLink } from "/src/js/letter.js";
import { qrDataUrl } from "/src/js/qr.js";

const GUEST = "คุณลุงสมชายและครอบครัว", GUEST_EN = "Mr. James Whitfield";
const named = new URLSearchParams(location.search).has("to");
document.body.classList.toggle("to", named);

const TEXT = { ...cardText(validateConfig(CONFIG_DEFAULTS), GUEST), guest_en: GUEST_EN };
const G = "/garden/";
const rng = (s) => () => ((s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
const f1 = (n) => n.toFixed(1);

// ── Words ──
const live = (k, tag = "span") => `<${tag} data-k="${k}">${TEXT[k]}</${tag}>`;
const bis = (st = "") => `<p class="bis" style="${st}">﷽</p>`;
const names = (s, to) => `<div class="nmw" style="--s0:${s}px;--s1:${to || s * 0.86}px"><h1 class="nm"><span class="a">May</span><i>&amp;</i> <span class="b">Non</span></h1></div>`;
const line1 = (s, st = "") => `<h1 class="nm one" style="--s:${s}px;${st}"><span>May</span><i>&amp;</i><span>Non</span></h1>`;
// Thai: short lines, and five clear steps of size (see the type scale in cards.html)
const inv = (st = "") => `<div class="inv" style="${st}"><p>เมย์ &amp; นนท์ ขอเรียนเชิญ</p>${live("guest", "em")}<p>${live("event")}</p></div>`;
const when = (k = "start") => `<p class="at">${live(k)}</p><p>เป็นต้นไป</p>`;
const where = `<p class="at">บ้านเจ้าสาว</p><p>${live("place")}</p>`;
// The date, set three ways: columns of figures with their words below; one big
// figure between the month and the year; one big figure beside them
const num = (k = "day") => `<p class="num">${live(k)}</p>`;
const tri = (d) => `<div class="tri" style="--d:${d}px">${[["day", "week"], ["mm", "mon"], ["yy", "year"]].map(([n, w]) => `<div>${num(n)}<p class="cap">${live(w)}</p></div>`).join("")}</div>`;
const flank = (d, st = "") => `<div class="flank" style="--d:${d}px;${st}"><p class="scr">${live("mon")}</p>${num()}<p class="yr">${live("year")}</p></div>`;
const lap = (d, st = "") => `<div class="lap" style="--d:${d}px;${st}">${num()}<div><p class="scr">${live("mon")}</p><p class="cap">${live("week")}<u></u>${live("year")}</p></div></div>`;
const two = (at = "", k) => `<div class="two ${at}"><div>${when(k)}</div><div>${where}</div></div>`;
const code = `<span class="q"><img alt=""></span>`;
const rsvp = (at = "") => `<div class="rs ${at}">${code}<p>แผนที่และตอบรับ</p></div>`;
const col = (st, ...x) => `<div class="col" style="justify-content:space-between;${st}">${x.join("")}</div>`;

// ── Paper and flowers ──
const fl = (n, x, y, w, r = 0, fx = "") => `<img class="fl" src="${G}${n}.webp" style="left:${x - w / 2}px;top:${y - w / 2}px;width:${w}px;height:${w}px;object-fit:contain;rotate:${r}deg;filter:${fx} drop-shadow(-4px 9px 9px #4a24303d)">`;
const pic = (n, st, m = "") => `<img class="f lift ${m}" src="${G}${n}.webp" style="${st}">`;
const WHITE = "saturate(.3) brightness(1.17) sepia(.05)", CREAM = "sepia(.3) saturate(.55) brightness(1.13)", PEACH = "hue-rotate(22deg) saturate(1.25)", BUTTER = "saturate(.5) brightness(1.08)";
const svg = (b) => `<svg class="f" width="1080" height="1512" viewBox="0 0 1080 1512" style="left:0;top:0;filter:none">${b}</svg>`;
const grain = (o = 0.28) => `<div class="grain" style="opacity:${o}"></div>`;
const FERN = "M1013.9 5.2C1007.8 50.7 959.2 85.3 910.3 87.7C923.6 40.6 968.2 0.9 1013.9 5.2ZM1012.4 30.2C1058.2 31.7 1097.6 76.6 1104.8 125.1C1056.6 116.6 1012.7 76.1 1012.4 30.2ZM1008.1 71.0C998.9 113.1 950.9 141.8 905.0 140.2C921.0 97.2 965.7 63.6 1008.1 71.0ZM1004.6 95.0C1047.3 100.1 1080.4 145.3 1083.3 191.1C1038.9 179.3 1001.2 137.9 1004.6 95.0ZM997.0 134.0C984.7 172.2 937.5 194.6 895.0 189.2C913.7 150.6 958.2 123.3 997.0 134.0ZM991.3 156.7C1030.5 165.4 1057.1 210.4 1055.5 253.2C1015.4 238.1 984.2 196.2 991.3 156.7ZM980.1 193.2C964.9 227.3 919.0 243.2 880.4 233.8C901.5 200.1 945.4 179.4 980.1 193.2ZM972.2 214.4C1007.4 226.6 1027.0 271.0 1020.9 310.3C985.6 292.1 961.3 250.0 972.2 214.4ZM957.1 248.1C939.2 277.5 895.4 286.6 861.1 273.5C884.4 245.1 927.0 231.4 957.1 248.1ZM946.9 267.4C977.5 283.0 990.0 326.0 979.5 361.2C949.4 340.1 932.5 298.7 946.9 267.4ZM927.7 297.8C907.5 322.1 866.5 324.5 837.2 308.0C862.1 285.4 902.6 278.7 927.7 297.8ZM914.9 315.0C940.5 333.5 945.8 374.2 931.4 404.6C907.1 381.3 897.5 341.4 914.9 315.0ZM891.5 341.8C869.8 360.5 832.7 356.6 808.8 337.4C834.5 320.9 871.8 320.8 891.5 341.8ZM876.1 356.6C896.2 377.0 894.7 414.3 877.1 439.4C858.9 414.8 856.5 377.5 876.1 356.6ZM848.1 379.1C825.9 392.3 793.6 383.0 775.5 362.3C800.9 351.7 834.0 357.5 848.1 379.1ZM829.9 391.3C844.5 412.6 837.2 445.4 817.7 464.8C805.5 440.1 809.2 406.7 829.9 391.3ZM815.0 400.0C807.6 422.5 779.3 436.5 754.0 434.3C765.2 411.4 791.9 394.6 815.0 400.0ZM1010.5 -40.0L1010.5 -25.9L1010.2 -11.8L1009.8 2.2L1009.1 16.1L1008.2 29.9L1007.1 43.5L1005.8 57.1L1004.2 70.5L1002.4 83.8L1000.4 97.0L998.1 110.1L995.6 122.9L992.8 135.7L989.8 148.3L986.6 160.7L983.1 172.9L979.3 185.0L975.3 196.9L971.0 208.5L966.5 220.0L961.6 231.3L956.6 242.4L951.2 253.2L945.5 263.9L939.6 274.3L933.4 284.4L926.9 294.4L920.0 304.0L912.9 313.5L905.5 322.6L897.8 331.5L889.8 340.1L881.5 348.5L872.8 356.5L863.9 364.3L854.6 371.7L845.0 378.9L835.0 385.7L824.7 392.2L814.1 398.4L815.9 401.6L826.7 395.4L837.1 389.0L847.3 382.1L857.1 375.0L866.6 367.6L875.8 359.8L884.6 351.8L893.2 343.4L901.4 334.7L909.3 325.8L916.9 316.6L924.2 307.1L931.3 297.4L938.0 287.4L944.4 277.2L950.6 266.7L956.4 256.0L962.0 245.0L967.3 233.8L972.3 222.5L977.0 210.9L981.5 199.1L985.7 187.1L989.6 174.9L993.3 162.6L996.7 150.0L999.9 137.3L1002.8 124.5L1005.5 111.5L1007.9 98.3L1010.1 85.0L1012.0 71.6L1013.8 58.0L1015.2 44.3L1016.5 30.5L1017.5 16.6L1018.4 2.6L1018.9 -11.5L1019.3 -25.7L1019.5 -40.0Z";
const fern = (st = "") => `<svg class="f" width="1080" height="720" style="left:0;top:0;filter:none;${st}"><path filter="url(#blind)" d="${FERN}"/></svg>`;
// A bed of paper roses seen from above; every seed grows another one
const bed = (seed, tint = "") => {
  const r = rng(seed), P = [];
  for (let i = 0; i < 4000 && P.length < 74; i++) {
    const x = r() * 1160 - 40, y = r() * 1600 - 40, w = 150 + r() * r() * 230;
    if (P.every((p) => Math.hypot(p[0] - x, p[1] - y) > (p[2] + w) * 0.36)) P.push([x, y, w]);
  }
  P.sort((a, b) => b[2] - a[2]);
  let h = "";
  for (const [x, y] of P) for (let k = 0; k < 2; k++) h += fl("one-leaf", x + (r() - 0.5) * 190, y + (r() - 0.5) * 190, 170 + r() * 80, r() * 360, `saturate(.75) brightness(1.12) ${tint}`);
  const K = [["one-pink", ""], ["one-pink", CREAM], ["one-pink", WHITE], ["one-pink", PEACH], ["one-pink", CREAM], ["one-lilac", "saturate(.55) brightness(1.1)"], ["one-mint", "saturate(.7)"]];
  for (const [x, y, w] of P) { const [n, fx] = K[Math.floor(r() * K.length)]; h += fl(n, x, y, w, r() * 360, `${fx} ${tint}`); }
  return h;
};
const add = (id, css, html) => document.body.insertAdjacentHTML("beforeend", `<section class="card" id="${id}" style="${css}">${html}</section>`);

// ── Arch: the gate of the garden ──
add("arch", "background:radial-gradient(ellipse 760px 1000px at 50% 45%,#fae6e2,#f0cfcc)",
  `<img class="f" src="${G}frame-back.webp" style="width:1540px;left:-230px;top:-222px">
  <div style="left:80px;top:62px;width:920px;height:1520px;border-radius:460px 460px 0 0;background:linear-gradient(155deg,#fff 20%,#fff8f3 55%,#f0ddd6);box-shadow:0 3px 8px #6d2c4422,0 30px 70px #6d2c443b"></div>
  <div style="left:102px;top:84px;width:876px;height:1520px;border-radius:438px 438px 0 0;background:#fbf6f0;box-shadow:inset 5px 7px 16px #6d2c4433,inset 0 0 2px #6d2c4440"></div>
  <div style="left:124px;top:106px;width:832px;height:1520px;border-radius:416px 416px 0 0;border:2.5px solid transparent;background:linear-gradient(#fbf6f0,#fbf6f0) padding-box,var(--foil) border-box"></div>${grain()}` +
  pic("frame-front", "width:1540px;left:-214px;top:-190px;clip-path:polygon(60% 0,100% 0,100% 76%,60% 76%)") +
  pic("corner-a", "width:920px;left:-190px;bottom:-170px") + pic("corner-b", "width:760px;right:-180px;bottom:-160px", "m") +
  col("inset:122px 140px 92px", bis(), names(228, 196), inv(), flank(176), two(), rsvp()));

// ── Fern: a magazine page with one pressed leaf ──
add("fern", "background:#fbf6f0;text-align:left",
  fern() + grain() + pic("corner-b", "width:1060px;right:-270px;bottom:-275px", "m") + `<p class="bis" style="left:84px;top:84px">﷽</p>
  <h1 class="nm" style="left:66px;top:216px;--s:248px"><span class="a" style="left:0;margin:-.3em">May</span><i style="left:.62em">&amp;</i> <span class="b" style="left:.5em;margin-top:-.06em">Non</span></h1>
  <div class="words">${inv()}${lap(190, "margin-left:-6px")}<div class="last">${rsvp()}${two("l")}</div></div>`);

// ── Ruby: tone on tone, foil on deep red ──
add("ruby", "",
  `${grain(0.5)}<div style="inset:46px;border:2px solid;border-image:var(--foil) 1;opacity:.6"></div>` +
  pic("hang-a", "width:600px;left:-110px;top:-84px") + pic("hang-b", "width:600px;right:-120px;top:-84px", "m") +
  pic("corner-a", "width:900px;left:-170px;bottom:-170px") + pic("corner-b", "width:820px;right:-170px;bottom:-170px", "m") +
  col("inset:104px 130px 88px", bis(), names(240, 206), inv(), tri(122), two(), rsvp()));

// ── Vellum: tracing paper over a bed of roses ──
add("vellum", "--ink:#4a3440;--plum:#74304a;--soft:#785463;background:#e9efe2",
  bed(11) + `<div style="left:84px;top:84px;width:912px;height:1344px;background:#fffdfbd1;backdrop-filter:blur(9px);box-shadow:0 0 0 1.5px #ffffffb0,0 16px 44px #4a243040"></div>` + grain(0.16) +
  col("inset:134px 130px 122px", bis(), names(252, 226), inv(), tri(126), `<div class="foot"><div class="det">${when()}${where}</div>${rsvp()}</div>`) +
  fl("one-leaf", 150, 1330, 230, -150, "saturate(.8)") + fl("one-leaf", 70, 1250, 220, -20, "saturate(.8)") + fl("one-pink", 96, 1392, 250, 20) + fl("one-pink", 216, 1452, 150, 80, CREAM) + fl("one-lilac", 60, 1250, 120, 10, "saturate(.6) brightness(1.08)"));

// ── Light: morning sun on bare paper ──
const sun = [[250, -20, 720, 152], [520, 190, 620, 160], [90, 330, 640, 140], [330, 560, 560, 150], [-10, 820, 560, 128]]
  .map(([x, y, w, a]) => `<img class="f" src="${G}one-leaf.webp" style="width:${w}px;left:${x - w / 2}px;top:${y - w / 2}px;rotate:${a}deg;filter:brightness(0) blur(8px);opacity:.1">`).join("");
add("light", "--ink:#4b4038;--plum:#5b4538;--soft:#6e5e52;--foil:linear-gradient(#cbb6a2,#cbb6a2);background:linear-gradient(140deg,#fbf8f3,#f1eae1)",
  sun + grain(0.42) + `<div style="inset:64px;border-radius:3px;box-shadow:inset 1.5px 2px 3px #6b503c40,1px 1.5px 0 #fff"></div><div style="left:108px;top:122px">${bis()}</div>` +
  fl("one-leaf", 812, 250, 300, 62, "saturate(.55)") + fl("one-leaf", 930, 400, 270, 140, "saturate(.55)") + fl("one-pink", 880, 292, 330, 14, "sepia(.12) saturate(.75) brightness(1.05)") +
  `<div class="lf" style="left:108px;top:500px">${line1(210, "margin-left:-14px")}${inv("margin-top:62px")}</div>
  <div class="lf ends" style="left:108px;bottom:120px;width:864px"><div>${lap(190, "margin:0 0 40px -6px")}${two("l")}</div>${rsvp("end")}</div>`);

// ── Toile: the garden engraved in one blue ink ──
add("toile", "--ink:#33455f;--plum:#3d5a85;--soft:#5c708d;--foil:linear-gradient(#7f97b8,#7f97b8);background:#f8f5ee",
  `<canvas width="2160" height="3024" style="width:1080px;height:1512px"></canvas>${grain(0.3)}` +
  col("inset:150px 200px 150px", bis(), line1(180), inv(), tri(112), two(), rsvp()));
const load = async (n) => { const i = new Image(); i.src = `${G}${n}.webp`; await i.decode(); return i; };
async function engrave() {
  const [a, b, c, v] = await Promise.all(["corner-a", "corner-b", "corner-c", "vine"].map(load));
  const x = document.querySelector("#toile canvas").getContext("2d", { willReadFrequently: true }), W = 2160, H = 3024;
  const put = (i, X, Y, w, fx, fy) => { x.save(); x.translate(X * 2, Y * 2); x.scale(fx, fy); x.drawImage(i, 0, 0, w * 2, (w * 2 * i.height) / i.width); x.restore(); };
  put(v, -70, 430, 250, 1, 1); put(v, 1150, 430, 250, -1, 1);
  put(a, -120, 900, 760, 1, 1); put(b, 1200, 900, 760, -1, 1); put(c, -110, 560, 690, 1, -1); put(b, 1190, 540, 650, -1, -1);
  const p = x.getImageData(0, 0, W, H).data, L = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) { const A = p[i * 4 + 3] / 255; L[i] = ((0.3 * p[i * 4] + 0.59 * p[i * 4 + 1] + 0.11 * p[i * 4 + 2]) / 255) * A + (1 - A); }
  const out = x.createImageData(W, H), o = out.data;
  for (let y = 2; y < H - 2; y++) for (let X = 2; X < W - 2; X++) {
    const i = y * W + X, A = p[i * 4 + 3] / 255;
    if (A < 0.04) continue;
    const e = Math.hypot(L[i + 2] - L[i - 2], L[i + 2 * W] - L[i - 2 * W]), t = Math.pow(1 - Math.min(1, Math.max(0, (L[i] - 0.32) / 0.56)), 1.05);
    const ph = ((X + y + 9 * Math.sin(y / 70) + 9 * Math.sin(X / 90)) / 7.2) % 1, w = Math.abs(((ph + 1) % 1) - 0.5) * 2; // the burin's lines
    const hatch = Math.min(1, Math.max(0, (t * 1.12 - w) * 4 + 0.1)), k = Math.min(1, Math.max(hatch * 0.86, (e - 0.07) * 7) + t * 0.16);
    o[i * 4] = 52; o[i * 4 + 1] = 82; o[i * 4 + 2] = 128; o[i * 4 + 3] = k * A * 235;
  }
  x.putImageData(out, 0, 0);
}

// ── Letters: a garden growing through M and N ──
{
  const L = (t, x, y) => `<div style="left:${x}px;top:${y}px;position:absolute;font:500 640px/1 'Cormorant Garamond',serif;color:#fffaf5;text-shadow:0 1px 0 #f3dcd2,0 3px 3px #6d2c4433,0 18px 26px #6d2c444d">${t}</div>`;
  const lf = (x, y, w, r) => fl("one-leaf", x, y, w, r, "saturate(.85) brightness(1.05)"), LILAC = "saturate(.7) brightness(1.08)";
  add("letters", "--ink:#4a2f3a;--plum:#74304a;--soft:#704553;background:linear-gradient(150deg,#f6dcd0,#efc6c2)",
    `${grain(0.36)}<div class="c" style="top:78px">${bis()}</div><div style="inset:0;scale:.86;transform-origin:50% 150px">` +
    lf(150, 288, 260, -40) + lf(400, 300, 210, 8) + lf(660, 758, 260, 150) + lf(930, 408, 250, 40) + lf(250, 728, 260, -130) + lf(560, 498, 240, 80) + fl("one-lilac", 500, 268, 130, 0, LILAC) + fl("one-pink", 905, 338, 190, 40, PEACH) +
    L("M", 44, 92) + L("N", 500, 262) + lf(120, 578, 230, -70) + lf(330, 598, 200, 100) + lf(880, 798, 230, 110) + lf(1010, 638, 220, 60) +
    fl("one-pink", 176, 548, 240, 10) + fl("one-pink", 318, 610, 140, 70, CREAM) + fl("one-lilac", 84, 432, 120, 0, LILAC) + fl("one-butter", 268, 478, 104, 30, BUTTER) +
    fl("one-pink", 914, 728, 250, 120, CREAM) + fl("one-pink", 1012, 578, 150, 20) + fl("one-lilac", 800, 790, 120, 0, LILAC) + fl("one-pink", 560, 390, 150, 80, WHITE) + fl("one-butter", 640, 464, 90, 0, BUTTER) +
    `</div><div class="lf ends" style="left:80px;right:80px;bottom:76px"><div>${line1(128, "margin:0 0 26px -8px")}${inv()}${lap(176, "margin:34px 0 28px -6px")}${two("l")}</div>${rsvp("end")}</div>`);
}

// ── Sea: the islands of Satun in cut paper ──
const ridge = (seed, base, hi, n) => {
  const r = rng(seed), T = [...Array(n)].map((_, k) => [((k + 0.1 + r() * 0.8) * 1180) / n - 50, 44 + r() * 58, hi * (0.3 + 0.7 * r())]);
  let d = `M-20 1512L-20 ${base}`;
  for (let x = -20; x <= 1100; x += 7) {
    let y = 0;
    for (const [c, w, h] of T) y = Math.max(y, h * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x - c) / w, 2.1)), 0.42));
    d += `L${x} ${f1(base - Math.max(-4, y + 5 * Math.sin(x / 17 + seed) + 3 * Math.sin(x / 7.3 + seed * 2)))}`;
  }
  return `${d}L1100 1512Z`;
};
const wave = (y, a, l, p) => { let d = `M-20 1512L-20 ${y}`; for (let x = -20; x <= 1100; x += 10) d += `L${x} ${f1(y + a * Math.sin(x / l + p))}`; return `${d}L1100 1512Z`; };
const boat = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" style="filter:drop-shadow(0 3px 3px #24444066)"><path d="M-70 -22C-52 4 48 6 74 -34C60 14 44 24 0 24S-58 14 -70 -22Z" fill="#8c4a58"/><path d="M-26 -4V-34H26V-4" fill="none" stroke="#6d3442" stroke-width="4"/><path d="M-36 -34C-20 -46 20 -46 36 -34Z" fill="#fffaf2"/></g>`;
const lay = (d, c) => `<g filter="url(#lay)"><path d="${d}" fill="${c}"/></g>`;
add("sea", "--ink:#33494a;--plum:#3f6263;--soft:#4c6667;--foil:linear-gradient(112deg,#b08a4b,#ecd6a0 26%,#bd9550 48%,#f0dfb0 70%,#a98242);background:#f8f3ea",
  svg(`<circle cx="540" cy="888" r="136" fill="#fffefb" style="filter:drop-shadow(0 5px 16px #6b8a8459)"/>` + lay(ridge(5, 1066, 120, 9), "#e3ebe5") + lay(ridge(29, 1084, 110, 8), "#c9dad4") + lay(ridge(47, 1098, 86, 7), "#a6c2bc") + lay(wave(1084, 5, 70, 0), "#dfeae7") + boat(640, 1102, 0.58) + lay(wave(1124, 6, 85, 2), "#eef3ee") + boat(300, 1150, 0.8) + lay(wave(1164, 7, 95, 4), "#fbf7ef")) + grain(0.34) +
  col("inset:72px 130px 0;justify-content:flex-start;gap:34px", bis(), names(204, 170), inv()) + flank(166, "left:60px;width:960px;top:812px;gap:92px") +
  `<div class="lf ends" style="left:96px;right:96px;bottom:64px;align-items:center">${two("l", "time")}${rsvp("end")}</div>`);

// ═════ English ═════
// Few words, so size does the talking. One hero per card (the names, or the date
// on "figures"), then the date, then the guest, then time and place; the small
// capitals and the Bismillah stay quiet.
const HOSTS = `<p class="lab">Together with their families</p>`;
const ask = (st = "") => `<div class="ask" style="${st}"><p>invite<s> you to their walimah</s></p>${live("guest_en", "em")}<p class="to-only">to their walimah</p></div>`;
const date = (size, st = "") => `<p class="dt" style="font-size:${size}px;${st}">${live("date_en")}</p>`;
const facts = (st = "") => `<div class="facts" style="${st}"><p>${live("when_en")}</p><p>${live("from_en")}</p><p class="pl">The Bride’s Home<br>Satun, Thailand</p></div>`;
const scan = (at = "") => `<div class="sc ${at}">${code}<p class="lab">Map &amp; RSVP</p></div>`;
const EN = (st) => `font-family:'Cormorant Garamond',serif;${st}`;
const PORCELAIN = "grayscale(1) contrast(.62) brightness(1.42) sepia(.1)";

// ── Window: a die-cut arch, the garden behind it ──
add("en-window", EN("background:linear-gradient(160deg,#fdfaf5,#f6efe7)"),
  grain(0.3) + `<div style="left:266px;top:168px;width:548px;height:460px;border-radius:274px 274px 0 0;border:2px solid transparent;background:linear-gradient(#faf6f0,#faf6f0) padding-box,var(--foil) border-box"></div>
  <div style="left:286px;top:188px;width:508px;height:420px;border-radius:254px 254px 0 0;overflow:hidden;background:#dfe9d8"><div style="position:absolute;left:-150px;top:-90px;width:1080px;height:1512px;scale:.8;transform-origin:0 0">${bed(11)}</div><div style="position:absolute;inset:0;border-radius:inherit;box-shadow:inset 9px 13px 22px #4a244066,inset 2px 3px 4px #4a244055"></div></div>` +
  fl("one-leaf", 818, 510, 190, 40, "saturate(.8)") + fl("one-leaf", 850, 590, 150, 110, "saturate(.8)") + fl("one-pink", 800, 556, 160, 20) + fl("one-pink", 870, 520, 90, 70, CREAM) + fl("one-lilac", 738, 596, 78, 0, "saturate(.6) brightness(1.08)") +
  col("inset:58px 100px 92px", bis("font-size:80px"), `<div style="height:462px;flex:none"></div>`, line1(196), ask(), `<div class="foot"><div class="det">${date(88)}${facts()}</div>${scan()}</div>`));

// ── Pearl: white roses on white paper ──
{
  const r = rng(31), P = [];
  for (let i = 0; i < 6000 && P.length < 40; i++) {
    const x = r() * 1200 - 60, w = 130 + r() * r() * 220, edge = 250 + 130 * Math.cos((x / 1080) * Math.PI * 2), y = r() * edge - 60;
    if (P.every((p) => Math.hypot(p[0] - x, p[1] - y) > (p[2] + w) * 0.34)) P.push([x, y, w]);
  }
  P.sort((a, b) => b[2] - a[2]);
  add("en-pearl", EN("--ink:#4b4038;--plum:#5b4538;--soft:#75655a;--foil:linear-gradient(112deg,#a98a63,#dcc39d 26%,#b0905f 48%,#e2cca8 70%,#a58455);background:linear-gradient(180deg,#f3ede6,#fbf8f3 45%)"),
    grain(0.3) + P.map(([x, y]) => fl("one-leaf", x + (r() - 0.5) * 180, y + 60 + r() * 60, 170 + r() * 90, 140 + r() * 80, PORCELAIN)).join("") + P.map(([x, y, w]) => fl(["one-pink", "one-pink", "one-butter", "one-pink", "one-lilac"][Math.floor(r() * 5)], x, y, w, r() * 360, PORCELAIN)).join("") +
    col("inset:462px 90px 104px", bis("font-size:80px"), line1(216), ask(), `<div class="foot"><div class="det">${date(92)}${facts()}</div>${scan()}</div>`));
}

// ── Figures: the date is the picture ──
add("en-figures", EN("background:linear-gradient(140deg,#fbf6f0,#f4e9e2);text-align:left"),
  grain(0.34) + `<div class="fig" style="left:52px;top:62px">${TEXT.date_en.split(".").map((n) => `<p>${n.slice(-2)}</p>`).join("")}</div><div style="left:592px;top:104px;width:0;height:1304px;border-left:2px solid;border-image:linear-gradient(#b27a66,#e9c2ae 30%,#bd8570 55%,#efcfbf 80%,#b0755f) 1"></div>` +
  fl("one-leaf", 236, 1440, 200, 70, "saturate(.8)") + fl("one-leaf", 330, 1486, 180, 100, "saturate(.8)") + fl("one-leaf", 40, 1392, 170, -30, "saturate(.8)") + fl("one-pink", 104, 1474, 232, 14) + fl("one-pink", 246, 1490, 124, 70, CREAM) + fl("one-lilac", 26, 1386, 88, 0, "saturate(.6) brightness(1.08)") +
  `<div class="lf stack" style="left:650px;top:104px;bottom:104px;width:380px">${bis("font-size:80px")}<div><h1 class="nm" style="--s:172px;margin:0 0 0 -8px"><span class="a" style="left:0;margin:-.3em">May</span><i style="left:.2em">&amp;</i> <span class="b" style="left:.1em;margin-top:-.02em">Non</span></h1></div>${ask()}${facts()}${scan("left")}</div>`);

// ── Column: a border of roses down one side ──
add("en-column", EN("background:linear-gradient(160deg,#fdfaf5,#f7f0e8)"),
  grain(0.3) + `<div style="left:0;top:0;width:324px;height:1512px;overflow:hidden;background:#dfe9d8;box-shadow:0 0 0 1px #fff,6px 0 26px #4a244040"><div style="position:absolute;left:-40px;top:0;width:1080px;height:1512px">${bed(23)}</div></div><div style="left:346px;top:0;width:0;height:1512px;border-left:2px solid;border-image:linear-gradient(#b27a66,#e9c2ae 24%,#bd8570 46%,#efcfbf 68%,#b0755f) 1"></div>` +
  `<div class="lf stack" style="left:424px;top:104px;bottom:104px;width:590px">${bis("font-size:80px")}<div>${HOSTS}<h1 class="nm" style="--s:236px;margin:40px 0 0 -14px"><span class="a" style="left:0;margin:-.3em">May</span><i style="left:.2em">&amp;</i> <span class="b" style="left:.1em;margin-top:-.02em">Non</span></h1></div>${ask()}${date(112)}<div class="ends">${facts()}${scan()}</div></div>`);

// ── Horizon: the sun over the islands of Satun ──
add("en-horizon", EN("--ink:#33494a;--plum:#3f6263;--soft:#4c6667;--foil:linear-gradient(112deg,#b08a4b,#ecd6a0 26%,#bd9550 48%,#f0dfb0 70%,#a98242);background:linear-gradient(#cfdfd9,#e2ebe5 70%)"),
  svg(`<circle cx="540" cy="560" r="462" fill="#fffdf8" style="filter:drop-shadow(0 8px 22px #33514d40)"/>` + lay(ridge(5, 1032, 170, 9), "#e3ebe5") + lay(ridge(29, 1058, 170, 8), "#c0d4cd") + lay(ridge(47, 1076, 130, 7), "#98b8b1") + lay(wave(1066, 5, 70, 0), "#dfeae7") + boat(690, 1084, 0.56) + lay(wave(1106, 6, 85, 2), "#eef3ee") + boat(330, 1132, 0.78) + lay(wave(1146, 7, 95, 4), "#fbf7ef")) + grain(0.34) +
  col("left:140px;right:140px;top:160px;height:744px;justify-content:flex-start", bis("font-size:78px"), HOSTS, line1(186), ask(), date(96)) +
  `<div class="lf ends" style="left:104px;right:104px;bottom:88px">${facts()}${scan()}</div>`);

// ── Evening: the same roses after dark, foil lettering ──
add("en-evening", EN("--ink:#f6e6dc;--plum:#f0d5c8;--soft:#e2c0b1;background:#2a1424"),
  bed(47, "brightness(.8) saturate(.9)") + `<div style="inset:0;background:#2a142440"></div><div style="inset:92px 96px;background:radial-gradient(ellipse 640px 860px at 50% 42%,#4a2340,#2a1424);box-shadow:0 4px 10px #12060f80,0 22px 60px #12060fb0"></div><div style="inset:114px 118px;border:2px solid;border-image:var(--foil) 1;opacity:.75"></div>` + grain(0.4) +
  col("inset:164px 150px 154px", bis("font-size:80px"), names(222, 172), ask(), date(104), `<div class="facts"><p>${live("both_en")}</p><p class="pl">The Bride’s Home, Satun, Thailand</p></div>`, scan()));

// ── For render.mjs ──
const box = (el, from) => { const a = el.getBoundingClientRect(), b = from.getBoundingClientRect(); return { x: a.x - b.x, y: a.y - b.y, w: a.width, h: a.height }; };
const r1 = (n) => Math.round(n * 10) / 10;
// Where each live word stands: anchor x (a = 0 left, .5 centre, 1 right),
// baseline y, the room it may take (w), font with $ for its size
const ROOM = { when_en: 390, from_en: 390, place: 296 }; // for "Wednesday afternoon", "from half past ten", and a longer address short of the code
function measure(card) {
  const runs = [...card.querySelectorAll("[data-k]")].filter((el) => el.getClientRects().length).map((el) => {
    const s = getComputedStyle(el), k = el.dataset.k;
    let block = el;
    while (getComputedStyle(block).display.startsWith("inline")) block = block.parentElement;
    const range = document.createRange();
    range.selectNodeContents(el);
    const b = box(range, card), room = box(block, card);
    const probe = document.createElement("span");
    probe.style.cssText = "display:inline-block;width:0;height:0";
    el.prepend(probe);
    const y = probe.getBoundingClientRect().bottom - card.getBoundingClientRect().y;
    probe.remove();
    const a = /^(day|mm|yy)$/.test(k) ? 0.5 : { center: 0.5, right: 1 }[s.textAlign] ?? 0;
    const wide = /guest|event/.test(k); // the lines that may grow to the margin
    const n = s.fontVariantNumeric === "lining-nums" ? { n: 1, t: r1(parseFloat(s.letterSpacing) || 0) } : {};
    const w = wide && !a ? 1010 - b.x : wide ? card.querySelector(".col").clientWidth : Math.max(b.w * 1.1, a ? room.w : Math.min(ROOM[k] || 0, 1040 - b.x));
    return { k, x: r1(b.x + b.w * a), y: r1(y), w: Math.round(w), a, f: `${s.fontWeight} $ ${s.fontFamily}`, s: parseFloat(s.fontSize), c: s.color, ...n };
  });
  const q = box(card.querySelector(".q img"), card);
  return { runs, qr: { x: r1(q.x), y: r1(q.y), w: r1(q.w) } };
}
window.layoutOf = (id) => measure(document.getElementById(id));

await Promise.all([
  engrave(),
  ...THEMES.map(async ({ id, ink, lang }) => {
    const img = document.querySelector(`#${id} .q img`);
    img.src = await qrDataUrl(qrLink(new URL(CONFIG_DEFAULTS.og_image).origin, named ? (lang ? GUEST_EN : GUEST) : ""), 640, ink);
    await img.decode();
  }),
  ...[...document.images].filter((i) => i.src).map((i) => i.decode()),
]);
await document.fonts.ready;
window.ready = true;
