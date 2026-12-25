import sharp from "sharp";
import { describe, it, expect, vi } from "vitest";
import { renderPage, ssrConfigScript } from "../../api/og.js";
import ogImage from "../../api/og-image.js";
import { CONFIG_DEFAULTS } from "../../src/js/config.js";

describe("api/og — config embedded in the page", () => {
  it("embeds the live sheet config for the client", () => {
    const s = ssrConfigScript({ groom_name: "นนท์" });
    expect(s).toBe('<script>window.__SSR_CONFIG={"groom_name":"นนท์"}</script>');
  });

  it("escapes < so sheet text cannot close the script tag", () => {
    const s = ssrConfigScript({ venue_name: "</script><img src=x onerror=alert(1)>" });
    expect(s.match(/<\/script>/g)).toHaveLength(1); // only our own closing tag
    expect(s).toContain("\\u003c/script>");
  });

  it("embeds nothing when GAS was unreachable (defaults must stay client-side)", () => {
    expect(ssrConfigScript(null)).toBe("");
  });
});

describe("api/og — link preview text", () => {
  it("fixes the sheet's weekday and trailing dot before crawlers see them", async () => {
    const { default: handler } = await import("../../api/og.js");
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          event_date_iso: "2027-02-28T00:00:00.000Z",
          event_date_display: "วันเสาร์ที่ 28 กุมภาพันธ์ พ.ศ. 2570",
          rsvp_deadline_display: "25 กุมภาพันธ์ 2570.",
        }),
      ),
    );
    let html = "";
    const res = { setHeader() {}, status: () => res, end() {}, send: (b) => (html = b) };
    await handler({ headers: { "user-agent": "facebookexternalhit/1.1;line-poker/1.0" } }, res);
    expect(html).toContain('og:title" content="เมย์ &amp; นนท์ — ขอเรียนเชิญร่วมงานวาลีมะห์ วันอาทิตย์ที่ 28');
    const meta = html.match(/<meta[^>]*(og|twitter):[^>]*>/g).join("\n");
    expect(meta).not.toContain("วันเสาร์");
    expect(html).toContain("ภายในวันที่ 25 กุมภาพันธ์ 2570\"");
  });
});

describe("api/og — a guest never waits for the sheet", () => {
  const load = async (headers) => {
    vi.resetModules();
    const { default: handler } = await import("../../api/og.js");
    const out = {};
    const res = { setHeader: (k, v) => (out[k] = v), status: () => res, end() {}, send: (b) => (out.html = b) };
    await handler({ headers, query: { to: "ต้น" } }, res);
    return out;
  };

  it("sends the page without the settings when they are late, and lets no one else have that page", async () => {
    vi.useFakeTimers();
    global.fetch = vi.fn(() => new Promise(() => {}));
    const page = load({ "user-agent": "Mozilla/5.0 (iPhone) Line/15.1" });
    await vi.waitFor(() => expect(global.fetch).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(1000);
    vi.useRealTimers();
    const out = await page;
    expect(global.fetch).toHaveBeenCalledWith("https://siriwan.kittipan.net/api/config");
    expect(out.html).toContain("ถึง คุณต้น");
    expect(out.html).not.toContain("__SSR_CONFIG=");
    expect(out["Cache-Control"]).toBe("no-store");
  });

  it("puts the kept settings into the page", async () => {
    global.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ venue_name: "บ้านเรา" })));
    const out = await load({ "user-agent": "Mozilla/5.0 (iPhone) Safari/604.1" });
    expect(out.html).toContain('__SSR_CONFIG={"venue_name":"บ้านเรา"}');
    expect(out["Cache-Control"]).toContain("s-maxage");
  });
});

describe("api/config — the sheet's last answer, kept by the CDN", () => {
  const ask = async (answer) => {
    const { default: handler } = await import("../../api/config.js");
    global.fetch = vi.fn(async () => answer);
    const out = { headers: {} };
    const res = { setHeader: (k, v) => (out.headers[k] = v), status: (c) => ((out.code = c), res), json: (d) => (out.body = d), end() {} };
    await handler({}, res);
    return out;
  };

  it("passes the settings on and may be served again while it refreshes", async () => {
    const out = await ask(new Response('{"venue_name":"บ้านเรา"}'));
    expect(out).toMatchObject({ code: 200, body: { venue_name: "บ้านเรา" } });
    expect(out.headers["Cache-Control"]).toContain("stale-while-revalidate");
  });

  it.each([["an error page", new Response("<html>", { status: 500 })], ["a list", new Response("[]")]])(
    "never keeps %s",
    async (_, answer) => expect(await ask(answer)).toEqual({ headers: {}, code: 502 }),
  );
});

describe("api/og — preview addressed to a ?to= guest", () => {
  const html = `<title>{{og_title}}</title><meta property="og:description" content="{{og_description}}" /><meta property="og:image" content="{{og_image}}" /></head>`;
  const cfg = { ...CONFIG_DEFAULTS, event_date_iso: "2099-01-01" };

  it("puts the guest's name in the title and date in the description", () => {
    const out = renderPage(html, cfg, null, "ต้น");
    expect(out).toContain("<title>ถึง คุณต้น — เมย์ &amp; นนท์ ขอเรียนเชิญร่วมงานวาลีมะห์</title>");
    expect(out).toMatch(/og:description" content="[^"]*14 มีนาคม/);
  });

  it("points og:image at the cover addressed to them", () => {
    const out = renderPage(html, cfg, null, "ต้น");
    expect(out).toContain(
      `og:image" content="https://siriwan.kittipan.net/api/og-image?to=${encodeURIComponent("ต้น")}&amp;v=`,
    );
  });

  it("uses the plain cover without a guest", () => {
    const out = renderPage(html, cfg, null, "");
    expect(out).toContain('og:image" content="https://siriwan.kittipan.net/og-cover.jpg?v=');
    expect(out).toContain("ขอเรียนเชิญร่วมงานวาลีมะห์ วันอาทิตย์ที่ 14");
  });

  it("shows the album cover after the wedding, whoever the link was for", () => {
    const out = renderPage(html, { ...cfg, event_date_iso: "2020-01-01" }, null, "ต้น");
    expect(out).toContain('og:image" content="https://siriwan.kittipan.net/og-album.jpg?v=');
  });

  it("survives an og_image that is a bare path or not an address", () => {
    const image = (og_image, extra) =>
      renderPage(html, { ...cfg, og_image, ...extra }, null, "").match(/og:image" content="([^"?]*)/)[1];
    expect(image("/x.jpg")).toBe("https://siriwan.kittipan.net/x.jpg");
    expect(image("https://")).toBe("https://siriwan.kittipan.net/og-cover.jpg");
    expect(image("/x.jpg", { event_date_iso: "2020-01-01" })).toBe("https://siriwan.kittipan.net/og-album.jpg");
    // our own endpoint, wherever the overriding picture is hosted
    expect(renderPage(html, { ...cfg, og_image: "https://cdn.test/a.jpg" }, null, "ต้น")).toContain(
      "https://siriwan.kittipan.net/api/og-image?to=",
    );
  });

  it("does not stack คุณ and escapes the name", () => {
    expect(renderPage(html, cfg, null, "คุณสมชาย")).toContain("<title>ถึง คุณสมชาย —");
    const out = renderPage(html, cfg, null, '"><script>x</script>');
    expect(out).not.toContain("<script>x");
    expect(out).toContain("&quot;&gt;&lt;script&gt;");
  });
});

describe("api/og-image — cover addressed to one guest", () => {
  const call = async (query) => {
    const res = { headers: {}, setHeader: (k, v) => (res.headers[k] = v) };
    res.status = (c) => ((res.code = c), res);
    res.send = (b) => (res.body = b);
    res.redirect = (c, u) => ((res.code = c), (res.location = u));
    await ogImage({ query }, res);
    return res;
  };

  it("returns a 1200×630 JPEG for a Thai name, small enough for chat apps", async () => {
    const res = await call({ to: "ต้น" });
    expect(res.code).toBe(200);
    expect(res.headers["Content-Type"]).toBe("image/jpeg");
    expect(await sharp(res.body).metadata()).toMatchObject({ format: "jpeg", width: 1200, height: 630 });
    expect(res.body.length).toBeLessThan(600_000);
  });

  it("sends name-less requests to the plain cover", async () => {
    const res = await call({ to: "  " });
    expect(res.code).toBe(302);
    expect(res.location).toBe("/og-cover.jpg");
  });
});
