import fs from "fs";
import { test, expect } from "@playwright/test";
import { mockGAS, DEFAULT_CONFIG } from "./helpers/mock-gas.js";
import { qrLink } from "../../src/js/letter.js";

test.describe("Homepage — page load", () => {
  test("loads without console errors and shows couple names", async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await mockGAS(page);
    await page.goto("/");
    // Dismiss loader
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator(".hero-names")).toBeVisible();
    await expect(page.locator(".hero-names")).toContainText("นนท์");
    await expect(page.locator(".hero-names")).toContainText("เมย์");

    expect(errors.filter((e) => !e.includes("favicon"))).toHaveLength(0);
  });

  test("shows couple names from server config", async ({ page }) => {
    await mockGAS(page, { config: { groom_name: "บอล", bride_name: "นิ่ม" } });
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator(".hero-names")).toContainText("บอล");
    await expect(page.locator(".hero-names")).toContainText("นิ่ม");
  });

  test("still loads with default values when server is unreachable", async ({
    page,
  }) => {
    await page.route("**/script.google.com/**", (route) =>
      route.abort("failed"),
    );
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator(".hero-names")).toBeVisible();
  });

  test("defaults never flip the page into memory mode when server is unreachable", async ({
    page,
  }) => {
    // Clock long past any default date — only real config may prove the
    // wedding is over; defaults must keep RSVP open
    await page.clock.setFixedTime(new Date("2099-12-31T12:00:00+07:00"));
    await page.route("**/script.google.com/**", (route) =>
      route.abort("failed"),
    );
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator("body")).not.toHaveClass(/post-event/);
    await expect(page.locator("#rsvp")).not.toHaveCSS("display", "none");
  });
});

test.describe("Homepage — URL parameters", () => {
  test("?to=NAME addresses the envelope to the guest", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?to=สมชาย");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const to = page.locator("#envelope-overlay .env-to");
    await expect(to).toBeVisible();
    await expect(to).toHaveText("ถึง คุณสมชาย"); // as in the letter
    // on the envelope: only the guest's name
    await expect(page.locator("#envelope-overlay .env-couple")).toBeHidden();
  });

  test("?g= from a card's QR code greets the guest the same way", async ({ page }) => {
    await mockGAS(page);
    await page.goto(qrLink("", "สมชาย"));
    await expect(page.locator(".env-to").first()).toHaveText("ถึง คุณสมชาย");
  });

  test("?to= (empty) addresses nobody", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?to=");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator("#envelope-overlay .env-to")).toBeHidden();
  });

  test("?goto=rsvp skips envelope and scrolls to RSVP", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#envelope-overlay")).toBeHidden({
      timeout: 10_000,
    });
    await expect(page.locator("#rsvp")).toBeInViewport({ timeout: 8_000 });
  });

  test("?goto=guestbook skips envelope and scrolls to guestbook", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=guestbook");
    await expect(page.locator("#envelope-overlay")).toBeHidden({
      timeout: 10_000,
    });
    await expect(page.locator("#guestbook")).toBeInViewport({ timeout: 8_000 });
  });
});

test.describe("Homepage — loader", () => {
  test("its ring closes as the page arrives, then it leaves the page", async ({ page }) => {
    await mockGAS(page);
    let answer;
    const held = new Promise((r) => (answer = r));
    await page.route(/script\.google\.com.*type=config/, async (route) => (await held, route.fallback()));
    await page.goto("/");
    await expect(page.locator(".loader-mark")).toBeVisible();
    // the fonts are here, the settings are not: half of what the parts have to close
    const left = () => page.locator(".loader-ring + .loader-ring").evaluate((r) => parseFloat(getComputedStyle(r).strokeDashoffset));
    await expect.poll(left, { timeout: 2_000 }).toBe(30);
    answer();
    await expect(page.locator("#page-loader")).toHaveCount(0);
    await expect(page.locator("#envelope-overlay")).toBeVisible();
  });
});

test.describe("Homepage — envelope", () => {
  test("envelope is shown on first visit", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator("#envelope-overlay")).toBeVisible();
  });

  test("tapping the envelope expands the card into the readable letter", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?to=สมชาย");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator("#envelope-overlay")).toBeVisible();
    // the envelope is addressed by hand, same wording as the letter
    await expect(page.locator("#envelope-overlay .env-to")).toHaveText(
      "ถึง คุณสมชาย",
    );
    await page.click(".envelope-body");
    // The risen card expands (hero transition) into the personal letter
    await expect(page.locator(".env-letter--open")).toBeVisible({
      timeout: 8_000,
    });
    // The salutation types itself onto the paper
    await expect(page.locator(".letter-to")).toContainText("คุณสมชาย", {
      timeout: 5_000,
    });
    // Tapping the paper completes the whole reveal instantly (never trap
    // the reader) — signature included
    await page.click(".env-letter--open");
    await expect(page.locator(".letter-sign")).toContainText("ด้วยรัก");
    // Guest closes the letter — it melts into the invitation page
    await page.click(".letter-continue");
    await expect(page.locator("#envelope-overlay")).toBeHidden({
      timeout: 4_000,
    });
    await expect(page.locator(".hero-names")).toBeVisible();
  });

  test("the letter's button works on the first tap while the pen is still writing", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?to=" + encodeURIComponent("คุณพ่อประเสริฐศักดิ์และครอบครัวบุญประเสริฐกุล"));
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await page.click(".envelope-body");
    const sheet = page.locator(".env-letter--open");
    await expect(sheet).toBeVisible({ timeout: 8_000 });
    const button = page.locator(".letter-continue");
    await expect(button).toHaveCSS("opacity", "1", { timeout: 3_000 });
    // a long name is written smaller, it doesn't push the letter off its sheet
    expect((await button.boundingBox()).width).toBeLessThan((await sheet.boundingBox()).width);
    await button.click();
    await expect(page.locator("#envelope-overlay")).toBeHidden({ timeout: 4_000 });
  });

  test("skip button goes straight to the card without the letter", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const skip = page.locator("#env-skip-btn");
    await skip.click();
    await expect(page.locator("#envelope-overlay")).toBeHidden({
      timeout: 3_000,
    });
    await expect(page.locator(".env-letter--open")).toBeHidden();
    await expect(page.locator(".hero-names")).toBeVisible();
  });

  test("footer replay button shows the envelope again", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=details");
    await expect(page.locator("#envelope-overlay")).toBeHidden({
      timeout: 10_000,
    });
    const replay = page.locator("#replay-envelope-btn");
    await replay.scrollIntoViewIfNeeded();
    await replay.click();
    // Reloads without ?goto and replays the envelope
    await expect(page.locator("#envelope-overlay")).toBeVisible({
      timeout: 10_000,
    });
    expect(page.url()).not.toContain("goto=");
  });

  test("music and fullscreen buttons are visible on envelope screen", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator("#env-music-btn")).toBeVisible();
    await expect(page.locator("#env-fullscreen-btn")).toBeVisible();
  });
});

test.describe("Homepage — event details", () => {
  test("detail cards show date, time, venue, and dress code", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });

    await expect(page.locator("p:has(> #dc-time)")).toHaveText("เริ่มงาน 11:00 น. เป็นต้นไป");
    await expect(page.locator("body")).not.toContainText("อาหาร"); // the sheet still holds a meal time
    await expect(page.locator("#dc-venue")).toContainText("สตูล");
    await expect(page.locator("#dc-dress")).toContainText("Pastel");
  });

  test("navigate button links to Google Maps", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });

    const href = await page.locator("#map-navigate-btn").getAttribute("href");
    expect(href).toMatch(/maps/);
  });

  test("add to calendar button links to Google Calendar", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });

    const href = await page.locator("#calendar-btn").getAttribute("href");
    expect(href).toContain("calendar.google.com");
  });
});

test.describe("Homepage — countdown", () => {
  test("shows countdown grid for a future event", async ({ page }) => {
    await mockGAS(page, { config: { event_date_iso: "2099-01-01" } });
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator(".countdown-grid")).toBeVisible();
    await expect(page.locator("#countdown-ended")).toBeHidden();
  });

  test("shows ended message for a past event", async ({ page }) => {
    await mockGAS(page, {
      config: { event_date_iso: "2020-01-01", event_time_ceremony: "10:00" },
    });
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator("#countdown-ended")).toBeVisible({
      timeout: 5_000,
    });
    await expect(page.locator(".countdown-grid")).toBeHidden();
  });
});

test.describe("Homepage — mobile layout", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("page loads without horizontal scroll on mobile", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 2); // 2px tolerance
  });
});

// ─── Gallery Preview (on main page) ──────────────────────────────────────────

const PREVIEW_PHOTOS = Array.from({ length: 8 }, (_, i) => ({
  url: `https://picsum.photos/seed/p${i}/400/300`,
  caption: `Preview ${i + 1}`,
  category: "wedding",
  visible: true,
  order: i + 1,
}));

test.describe("Homepage — gallery preview", () => {
  test("shows preview grid when photos exist", async ({ page }) => {
    await mockGAS(page, { photos: PREVIEW_PHOTOS });
    await page.goto("/?goto=guestbook");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(
      page.locator("#gallery-section, #gallery, .gallery-preview"),
    ).toBeVisible({ timeout: 8_000 });
  });

  test("shows at most 6 photos in the preview grid", async ({ page }) => {
    await mockGAS(page, { photos: PREVIEW_PHOTOS });
    await page.goto("/?goto=guestbook");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    // Wait for gallery items to render
    await page
      .waitForSelector(".gallery-item, #gallery-preview-grid .gallery-item", {
        timeout: 10_000,
      })
      .catch(() => {});
    const items = await page
      .locator(
        "#gallery-preview-grid .gallery-item, .gallery-preview .gallery-item",
      )
      .count();
    expect(items).toBeLessThanOrEqual(6);
  });

  test("'View All' button is visible when there are more than 6 photos", async ({
    page,
  }) => {
    await mockGAS(page, { photos: PREVIEW_PHOTOS }); // 8 photos
    await page.goto("/?goto=guestbook");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(
      page.locator("#gallery-view-all, [id*='view-all']"),
    ).toBeVisible({ timeout: 8_000 });
  });

  test("gallery section is hidden when no photos exist", async ({ page }) => {
    await mockGAS(page, { photos: [] });
    await page.goto("/?goto=guestbook");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    // Section should either be hidden or show empty state (not crash)
    const section = page.locator("#gallery-section, #gallery");
    const isHidden = await section.isHidden().catch(() => true);
    const hasItems = await page
      .locator("#gallery-preview-grid .gallery-item")
      .count();
    expect(isHidden || hasItems === 0).toBe(true);
  });

  test("clicking a preview photo opens the photo viewer", async ({ page }) => {
    await mockGAS(page, { photos: PREVIEW_PHOTOS });
    await page.goto("/?goto=guestbook");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    // the couple's photo, on its own before it opens up
    const lead = page.locator(".moment-pic");
    await lead.waitFor({ state: "visible", timeout: 10_000 });
    await lead.click();
    await expect(page.locator(".pswp")).toBeVisible({ timeout: 5_000 });
    await expect(page.locator(".pswp__counter")).toHaveText("1 / 8");
    await page.keyboard.press("Escape");
    await expect(page.locator(".pswp")).toHaveCount(0);

    // and the polaroids of the strip, once it has joined them
    await page.locator("#gallery").evaluate((g) => {
      const run = g.offsetHeight - g.querySelector(".album-view").offsetHeight;
      document.querySelector(".snap-wrap").scrollTo({ top: g.offsetTop + run, behavior: "instant" });
    });
    await expect(page.locator("#gallery")).toHaveClass(/is-landed/);
    for (const n of [0, 1]) {
      // (locator.click() scrolls first, and the strip is only there at the end of the scroll)
      const print = await page.locator(".polaroid").nth(n).boundingBox();
      await page.mouse.click(print.x + 40, print.y + print.height / 2);
      await expect(page.locator(".pswp__counter")).toHaveText(`${n + 1} / 8`);
      // soft on the page, true colours in the viewer
      await expect(page.locator(".polaroid img").nth(n)).toHaveCSS("filter", /saturate/);
      await expect(page.locator(".pswp__img").first()).toHaveCSS("filter", "none");
      await page.keyboard.press("Escape");
      await expect(page.locator(".pswp")).toHaveCount(0);
    }
  });
});

test.describe("Homepage — envelope session memory", () => {
  test("envelope already open when session flag is set", async ({ page }) => {
    await mockGAS(page);
    // Set sessionStorage before loading — same-session revisit skips the show
    await page.addInitScript(() => {
      sessionStorage.setItem("envelope_opened", "1");
    });
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator("#envelope-overlay")).toBeHidden({
      timeout: 5_000,
    });
  });

  test("the garden opens round the names, then leaves the finished page behind", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await page.click(".envelope-body");
    await expect(page.locator(".env-letter--open")).toBeVisible({ timeout: 10_000 });
    await page.click(".env-letter--open");
    await page.click(".letter-continue");
    await expect(page.locator(".hero-date")).toHaveClass(/is-inked/, { timeout: 8_000 });
    await expect(page.locator(".hero-names canvas, .hero-arch-opening, .is-climbing")).toHaveCount(0, { timeout: 6_000 });
    await expect(page.locator(".last-petal")).toHaveCount(1);
  });

  test("Safari on a new iPhone: the page fills the screen behind the bars", async ({ browser }) => {
    const open = async (version) => {
      const context = await browser.newContext({
        viewport: { width: 402, height: 714 }, screen: { width: 402, height: 874 }, isMobile: true, hasTouch: true,
        userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1`,
      });
      const page = await context.newPage();
      await mockGAS(page);
      // how far below the envelope's middle the loader's "&" comes to rest, on a
      // phone so busy that the page's own move behind the clock (after 100 ms)
      // comes when the "&" is already on its way
      await page.addInitScript(() => {
        const later = window.setTimeout;
        window.setTimeout = (fn, ms, ...a) => (fn === window.__nudge ? 0 : later(fn, ms, ...a));
        new MutationObserver((_, watch) => {
          const mark = document.querySelector(".loader--sealed .loader-mark");
          if (!mark) return;
          watch.disconnect();
          setTimeout(() => window.__nudge?.(), 200);
          const mid = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
          setTimeout(() => (window.__landed = mid(mark) - mid(document.querySelector(".envelope-body"))), 700);
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
      });
      await page.goto("/");
      await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
      expect(await page.evaluate(() => window.__landed)).toBeCloseTo(17, 0); // on the wax
      return page;
    };
    const page = await open("26.5");
    const box = (sel) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; });
    await expect.poll(() => box("#envelope-overlay")).toEqual([-62, 874]);
    // buttons stay between the bars
    const music = await page.locator("#env-music-btn").boundingBox();
    expect(music.y + music.height).toBeLessThan(714);
    // nothing unseen is pinned over the window: Safari would tint its bars with it
    expect(await page.evaluate(() => [...document.body.querySelectorAll("*")].filter((e) => {
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      return s.position === "fixed" && s.visibility !== "hidden" && r.width > 300 && r.height > 300;
    }).map((e) => e.id || e.className))).toEqual([]);
    await page.click("#env-skip-btn");
    await expect(page.locator("#envelope-overlay")).toBeHidden();
    // typing may push the page; it comes back
    await page.locator("#guest-name").focus();
    await page.evaluate(() => scrollTo(0, 100));
    await page.locator("#guest-name").blur();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(62);
    await page.context().close();

    const older = await open("18.5");
    expect(await older.evaluate(() => [document.documentElement.classList.contains("edge"), scrollY])).toEqual([false, 0]);
    await older.context().close();
  });

  test("reduced motion opens with a simple fade", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await mockGAS(page);
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await page.click(".envelope-body");
    // Reduced motion jumps straight to the readable letter, no theatrics
    await expect(page.locator(".env-letter--open")).toBeVisible({
      timeout: 3_000,
    });
    await page.click(".letter-continue");
    await expect(page.locator("#envelope-overlay")).toBeHidden({
      timeout: 3_000,
    });
    await context.close();
  });
});

test.describe("Details — Apple Calendar (.ics)", () => {
  test("clicking the .ics option downloads a valid file (non-iOS)", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "mobile",
      "iOS navigates to /api/ics instead of a blob download",
    );
    await mockGAS(page);
    await page.goto("/?goto=details");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const btn = page.locator("#calendar-ics-btn");
    await btn.scrollIntoViewIfNeeded();
    await expect(btn).toBeVisible({ timeout: 10_000 });

    const downloadPromise = page.waitForEvent("download");
    await btn.click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/\.ics$/);
    const filePath = await download.path();
    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toContain("BEGIN:VCALENDAR");
    expect(content).toContain("SUMMARY:งานวาลีมะห์ เมย์ & นนท์");
    // Mock config: 2099-08-01 11:00 Bangkok → 04:00 UTC
    expect(content).toContain("DTSTART:20990801T040000Z");
    expect(content).toContain("END:VCALENDAR");
  });

  test("iOS: the promoted calendar button opens /api/ics with event params", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "needs the iPhone UA");
    await mockGAS(page);
    // The dev server has no serverless functions — stub the endpoint
    await page.route("**/api/ics*", (route) =>
      route.fulfill({
        status: 200,
        headers: {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'attachment; filename="wedding-non-may.ics"',
        },
        body: "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n",
      }),
    );
    await page.goto("/?goto=details");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const btn = page.locator("#calendar-ics-btn");
    await btn.scrollIntoViewIfNeeded();
    await expect(btn).toBeVisible({ timeout: 10_000 });

    const requestPromise = page.waitForRequest(/\/api\/ics/);
    await btn.click();
    const request = await requestPromise;

    const url = new URL(request.url());
    expect(url.searchParams.get("date")).toBe("2099-08-01");
    expect(url.searchParams.get("start")).toBe("11:00");
    expect(url.searchParams.get("groom")).toBe("นนท์");
    // Regular Safari UA — no LINE breakout param
    expect(url.searchParams.get("openExternalBrowser")).toBeNull();
  });
});

test.describe("Details — smart calendar adapts to platform", () => {
  test("promotes the platform's calendar option and demotes the other", async ({
    page,
  }, testInfo) => {
    const apple = testInfo.project.name === "mobile"; // iPhone 14 UA
    await mockGAS(page);
    await page.goto("/?goto=details");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });

    if (apple) {
      // .ics is the big button, Google Calendar demotes to the alt row
      await expect(page.locator("#calendar-ics-btn")).toHaveClass(/map-btn/);
      await expect(page.locator("#calendar-ics-btn .map-btn-label")).toHaveText(
        "บันทึกปฏิทิน",
      );
      await expect(page.locator("#map-actions-alt #calendar-btn")).toHaveClass(
        /cal-alt-link/,
      );
      await expect(page.locator("#map-apple-link")).toBeVisible();
    } else {
      // Google Calendar stays primary, .ics demotes to the alt row
      await expect(page.locator("#calendar-btn")).toHaveClass(/map-btn/);
      await expect(
        page.locator("#map-actions-alt #calendar-ics-btn"),
      ).toHaveClass(/cal-alt-link/);
      await expect(page.locator("#map-apple-link")).toBeHidden();
    }
    await expect(page.locator("#copy-address-btn")).toBeVisible();
    // the buttons come right after the card, before the map
    const [card, nav, map] = await page.evaluate(() => [".details-cards", "#map-navigate-btn", "#map-card"].map((s) => document.querySelector(s).getBoundingClientRect().toJSON()));
    expect(nav.top).toBeGreaterThanOrEqual(card.bottom);
    if (apple) expect(nav.bottom).toBeLessThanOrEqual(map.top);
  });
});

test.describe("Homepage — 3D envelope & petal names", () => {
  test("3D envelope opens into the letter and dissolves into the page", async ({
    page,
  }) => {
    await mockGAS(page);
    // E2E runs the classic envelope by default — opt this test into 3D
    await page.addInitScript(() => {
      window.__ENVELOPE_MODE = "3d";
    });
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const hasWebGL2 = await page.evaluate(
      () => !!document.createElement("canvas").getContext("webgl2"),
    );
    test.skip(!hasWebGL2, "runner has no WebGL2");
    await expect(page.locator(".env3d-canvas")).toBeAttached();
    // drawn at the size it is shown, or the envelope looks stretched
    expect(await page.locator(".env3d-canvas").evaluate((c) => Math.abs(c.width / c.height - c.clientWidth / c.clientHeight))).toBeLessThan(0.01);
    await page.click(".envelope-body");
    await expect(page.locator(".env-letter--open")).toBeVisible({
      timeout: 10_000,
    });
    // first tap completes the text reveal, the next one continues
    await page.click(".env-letter--open");
    await page.click(".letter-continue");
    await expect(page.locator("#envelope-overlay")).toBeHidden({
      timeout: 5_000,
    });
    // scene disposed with the overlay
    await expect(page.locator(".env3d-canvas")).toHaveCount(0);
    // the pen writes both names, then leaves the real text behind
    await expect(page.locator(".hero-names canvas")).toHaveCount(0, { timeout: 6_000 });
    await expect(page.locator(".hero-names .hero-name--second")).toHaveCSS("color", "rgb(109, 44, 68)");
  });

  test("tapping the names scatters them into petals that reassemble", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.addInitScript(() => {
      sessionStorage.setItem("envelope_opened", "1");
    });
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await page.locator(".hero-names .hero-name--first").click();
    await expect(page.locator(".petal-names-canvas")).toBeVisible();
    await expect(page.locator(".hero-names")).toHaveCSS("opacity", "0");
    // petals settle back into the real text
    await expect(page.locator(".petal-names-canvas")).toBeHidden({
      timeout: 6_000,
    });
    await expect(page.locator(".hero-names")).toHaveCSS("opacity", "1");
  });
});


test.describe("Stationery touches", () => {
  test("what is left of the day ticks on one line, clear of the flowers", async ({ page }, info) => {
    await mockGAS(page);
    await page.goto("/?goto=countdown");
    await expect(page.locator("#cd-secs")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".countdown-unit")).toHaveCount(3);
    const [line, flowers] = await page.evaluate(() => [".countdown-grid", "#countdown .g-bl"].map((s) => document.querySelector(s).getBoundingClientRect().toJSON()));
    // (the picture's own top corner is empty, so its box may start a little higher)
    if (info.project.name === "mobile") expect(flowers.top).toBeGreaterThan(line.top);
    const first = await page.locator("#cd-secs").textContent();
    await expect(page.locator("#cd-secs")).not.toHaveText(first, {
      timeout: 3_000,
    });
    await expect(page.locator("#cd-secs")).toHaveText(/^\d\d$/);
  });

  test("the garden scrolls freely and petals stay behind the text", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=hero");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const rest = await page.evaluate(async () => {
      const w = document.querySelector(".snap-wrap");
      w.scrollTo({ top: 300, behavior: "instant" });
      await new Promise((d) => setTimeout(d, 700));
      return w.scrollTop; // a snapping page would have moved on by itself
    });
    expect(Math.abs(rest - 300)).toBeLessThan(2);
    await expect(page.locator(".petal-rain-particle").first()).toHaveCSS("z-index", "-1");
    // today's rose is painted once the guest reaches the countdown
    await page.locator("#bloom").scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const c = document.getElementById("bloom");
          return c.getContext("2d").getImageData(200, 200, 40, 200).data.some((v) => v > 0);
        }),
      )
      .toBe(true);
  });

  test("the arches open onto the details, and never hold the page", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=hero");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const jump = (y) =>
      page.evaluate((y) => {
        const g = document.getElementById("gate");
        const w = document.querySelector(".snap-wrap");
        w.scrollTo({ top: g.offsetTop + y * innerHeight, behavior: "instant" });
      }, y);
    // arches are painted on one canvas: count the painted pixels
    const painted = () =>
      page.evaluate(() => {
        const c = document.getElementById("gate-arches");
        const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 400) if (d[i]) n++;
        return n;
      });
    await jump(-0.3); // at the entrance: the words, the date far behind
    await expect.poll(painted).toBeGreaterThan(20);
    await expect(page.locator(".gate-line")).toHaveCSS("visibility", "visible");
    await expect(page.locator("#day")).toHaveCSS("visibility", "visible");
    const wide = async () => (await page.locator("#day-num").boundingBox()).width;
    const far = await wide();
    await jump(1.35); // the walk ends at the date, the words are gone
    await expect(page.locator("#day-num")).toBeInViewport();
    await expect.poll(wide).toBeGreaterThan(far * 4);
    await expect(page.locator("#day")).toHaveCSS("opacity", "1");
    await expect(page.locator("#day-num")).toHaveText("1");
    await expect(page.locator(".gate-line")).toHaveCSS("visibility", "hidden");
    // arches wider than the phone must not let the page slide sideways
    await expect(page.locator(".snap-wrap")).toHaveCSS("overflow-x", "hidden");
  });

  test("sections are sheets of plain paper that hide the falling petals", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator(".sheet")).toHaveCount(6);
    const paper = await page.evaluate(() =>
      [...document.querySelectorAll(".sheet")].map((el) => {
        const s = getComputedStyle(el), r = el.getBoundingClientRect();
        return [s.backgroundImage, s.backgroundColor.startsWith("rgb("), Math.round(r.width) >= document.body.clientWidth];
      }),
    );
    for (const p of paper) expect(p).toEqual(["none", true, true]);
    // the writing sheet still opens above every one of them
    await page.locator("#gb-composer-trigger").click();
    await expect(page.locator("#gb-composer")).toHaveClass(/open/);
    await expect
      .poll(() => page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight * 0.3)?.closest("#gb-composer")))
      .toBe(true);
  });

  test("sheets share one quiet cut, and the one underneath sinks as the next slides over", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=details");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const cuts = await page.locator(".sheet > .cut path").evaluateAll((ps) => ps.map((p) => p.getAttribute("d")));
    expect(cuts).toHaveLength(6);
    expect(new Set(cuts).size).toBe(1);
    const sunk = (share) =>
      page.evaluate(async (y) => {
        const w = document.querySelector(".snap-wrap"), d = document.getElementById("details");
        w.scrollTo({ top: d.offsetTop + d.offsetHeight - innerHeight * y, behavior: "instant" });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return parseFloat(getComputedStyle(d).translate.split(" ")[1]) || 0;
      }, share);
    test.skip(!(await page.evaluate(() => CSS.supports("animation-timeline: view()"))), "no scroll-driven animation");
    expect(await sunk(1)).toBe(0); // still being read
    expect(await sunk(0.2)).toBeGreaterThan(20);
  });

  const COUPLE = { photos: [{ url: "https://photos.test/a.svg", caption: "a", category: "wedding", visible: true, order: 0 }] };
  const servePhotos = (page) =>
    page.route(/photos\.test|googleusercontent/, (r) =>
      r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#7a9"/></svg>' }));

  for (const [width, height, photo] of [[320, 470, "#countdown"], [375, 553, "#countdown"], [360, 640, "#hero"], [412, 732, "#hero"], [1366, 650, "#hero"]])
    test(`the whole first screen fits ${width}x${height}, the photo is in ${photo}`, async ({ page }) => {
      await mockGAS(page, COUPLE);
      await servePhotos(page);
      await page.setViewportSize({ width, height });
      for (const path of ["/", "/non"]) {
        await page.goto(`${path}?goto=hero`);
        await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
        await expect(page.locator(`${photo} .hero-photo`)).toHaveClass(/is-here/);
        const box = (s) => page.locator(s).boundingBox();
        const [top, names, links] = [await box(".bismillah"), await box(".hero-names"), await box(".hero-links")];
        expect(top.y).toBeGreaterThan(8);
        expect(names.x).toBeGreaterThanOrEqual(0);
        expect(names.x + names.width).toBeLessThanOrEqual(width);
        expect(links.y + links.height).toBeLessThan(height - 40);
      }
    });

  test("the photo's arch comes into flower when the guest reaches it", async ({ page }) => {
    await mockGAS(page, COUPLE);
    await servePhotos(page);
    await page.setViewportSize({ width: 375, height: 553 }); // too short to have it on the first screen
    await page.goto("/");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator(".hero-photo")).toHaveClass(/is-here/);
    await page.click(".envelope-body");
    await expect(page.locator(".env-letter--open")).toBeVisible({ timeout: 10_000 });
    await page.click(".env-letter--open");
    await page.click(".letter-continue");
    const opening = page.locator(".hero-arch-opening");
    await expect(opening).toHaveCount(1);
    await expect(page.locator(".hero-date")).toHaveClass(/is-inked/, { timeout: 8_000 });
    await expect(opening).toHaveCount(1); // still a bud: nobody has seen it yet
    await page.locator(".hero-arch").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(opening).toHaveCount(0, { timeout: 6_000 });
    await expect(page.locator(".hero-arch-leaves").nth(1)).toBeVisible();
  });

  test("shortcuts under the date glide to the map and the reply form", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=hero");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    for (const [name, target] of [["แผนที่", "#map-card"], ["ตอบรับ", "#rsvp"]]) {
      await page.locator(".snap-wrap").evaluate((w) => w.scrollTo({ top: 0, behavior: "instant" }));
      const link = page.locator(".hero-links").getByRole("link", { name });
      expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await link.click();
      await expect
        .poll(() => page.locator(target).evaluate((e) => Math.abs(e.getBoundingClientRect().top) < innerHeight * 0.3))
        .toBe(true);
    }
    expect(new URL(page.url()).hash).toBe(""); // the address stays shareable
  });

  test("polaroids develop once seen; a photo that cannot load is taken away", async ({
    page,
  }) => {
    await mockGAS(page, {
      photos: ["good", "bad"].map((n, i) => ({ url: `https://photos.test/${n}.png`, caption: n, category: "wedding", visible: true, order: i })),
    });
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    let asked = 0;
    await page.route("**/photos.test/good.png", (r) => r.fulfill({ contentType: "image/png", body: png }));
    await page.route("**/photos.test/bad.png", (r) => (asked++, r.fulfill({ status: 429, body: "" })));
    await page.goto("/?goto=gallery");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await page.locator(".polaroid").first().scrollIntoViewIfNeeded();
    await expect(page.locator(".polaroid").first()).toHaveClass(/is-developed/);
    await expect(page.locator(".polaroid")).toHaveCount(1, { timeout: 10_000 });
    expect(asked).toBeLessThanOrEqual(4); // hero and strip: one retry each, never a loop
  });

  test("the couple's photo opens up as the page scrolls, then joins the strip", async ({ page }, info) => {
    await mockGAS(page, {
      photos: ["one", "two", "three"].map((n, i) => ({ url: `https://photos.test/${n}.svg`, caption: n, category: "pre-wedding", visible: true, order: i })),
    });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#7a9"/></svg>';
    await page.route("**/photos.test/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: svg }));
    await page.goto("/?goto=hero");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const gallery = page.locator("#gallery");
    await expect(gallery).toHaveClass(/has-moment/, { timeout: 10_000 });
    // how far through the scene: 0 = it reaches the top, 1 = it lets go
    const scrollTo = (at) =>
      gallery.evaluate((g, p) => {
        const run = g.offsetHeight - g.querySelector(".album-view").offsetHeight;
        document.querySelector(".snap-wrap").scrollTo({ top: g.offsetTop + run * p, behavior: "instant" });
      }, at);
    const picture = page.locator(".moment-pic");
    const { width, height } = page.viewportSize();

    await scrollTo(0);
    await expect.poll(async () => (await picture.boundingBox()).width).toBeLessThan(Math.min(width * 0.8, 340));
    await scrollTo(0.5);
    // a phone is filled edge to edge; a wide screen shows the whole print
    if (info.project.name === "mobile") {
      await expect.poll(async () => (await picture.boundingBox()).width).toBeGreaterThanOrEqual(width);
      await expect.poll(async () => (await picture.boundingBox()).height).toBeGreaterThanOrEqual(height);
    } else {
      await expect.poll(async () => (await picture.boundingBox()).height).toBeGreaterThan(height * 0.7);
    }
    await scrollTo(1);
    await expect(gallery).toHaveClass(/is-landed/);
    // it lands exactly where the real polaroid lies
    const [a, b] = await Promise.all([picture.boundingBox(), page.locator(".polaroid img").first().boundingBox()]);
    for (const k of ["x", "y", "width", "height"]) expect(Math.abs(a[k] - b[k])).toBeLessThan(1);
    await expect(page.locator(".polaroid")).toHaveCount(3);
    await scrollTo(0.5); // and back again
    await expect(gallery).not.toHaveClass(/is-landed/);
  });

  test("the date is one line of ink, and phones have no dots beside the headings", async ({
    page,
  }, info) => {
    await mockGAS(page);
    await page.goto("/?goto=hero");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator(".hero-date")).toHaveText("01 . 08 . 2099"); // complete at once
    await expect(page.locator(".hero-date")).toHaveCSS("opacity", "1");
    const dots = page.locator(".scroll-nav");
    if (info.project.name === "mobile") await expect(dots).toBeHidden();
    else await expect(dots).toBeVisible();
    // the countdown stands in one row
    const tops = await page.locator(".countdown-unit").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  });

  test("each tap on the heart opens another flower", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=guestbook");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    const heart = page.locator("#send-heart-btn");
    await heart.click();
    await heart.click();
    await expect(page.locator(".wreath-flower")).toHaveCount(2);
    await expect(page.locator("#heart-hint")).toContainText("10");
  });

  test("every flower of the heart opens on the leafy branches", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=guestbook");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    for (let i = 0; i < 12; i++) await page.locator("#send-heart-btn").dispatchEvent("click");
    await expect(page.locator(".wreath-flower")).toHaveCount(12);
    // how far (in % of the picture) each flower's middle is from the nearest leaf or stem
    const gaps = await page.evaluate(async () => {
      const img = document.querySelector("#heart-wreath > img");
      await img.decode();
      const c = Object.assign(document.createElement("canvas"), { width: 200, height: 200 }), x = c.getContext("2d");
      x.drawImage(img, 0, 0, 200, 200);
      const { data } = x.getImageData(0, 0, 200, 200), green = [];
      for (let i = 0; i < 40000; i++) if (data[i * 4 + 3] > 128) green.push([(i % 200) / 2, Math.floor(i / 200) / 2]);
      return [...document.querySelectorAll(".wreath-flower")].map((f) => Math.min(...green.map(([a, b]) => Math.hypot(a - parseFloat(f.style.left), b - parseFloat(f.style.top)))));
    });
    expect(Math.max(...gaps)).toBeLessThan(3);
  });

  test("the page ends in a plain footer, one scroll past the gallery", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=gallery");
    await expect(page.locator("#page-loader")).toBeHidden({ timeout: 15_000 });
    await page.evaluate(() => {
      const w = document.querySelector(".snap-wrap");
      w.scrollTo({ top: w.scrollHeight, behavior: "instant" });
    });
    await expect(page.locator("#footer-names")).toBeInViewport();
    await expect(page.locator("#share-btn")).toBeInViewport();
    await expect(page.locator("#guest-garden")).toHaveClass(/is-up/);
    // no extra scroll runway between the gallery and the footer
    const gap = await page.evaluate(() => {
      const g = document.getElementById("gallery");
      return document.querySelector("footer").offsetTop - (g.offsetTop + g.offsetHeight);
    });
    expect(gap).toBeLessThan(2);
    // the browser's bars wear the colour of the paper, down to the last pixel
    const bar = page.locator('meta[name="theme-color"]');
    await page.evaluate(() => { const w = document.querySelector(".snap-wrap"); w.scrollTo({ top: w.scrollHeight, behavior: "instant" }); });
    await expect(bar).toHaveAttribute("content", "#fffaf3");
    await page.evaluate(() => document.querySelector(".snap-wrap").scrollTo({ top: 0, behavior: "instant" }));
    await expect(bar).toHaveAttribute("content", "#f8dedb");
  });

  test("choosing attendance stamps the reply paper", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-form")).toBeVisible({ timeout: 10_000 });
    await page.click('label[for="attend-yes"]');
    await expect(page.locator("#rsvp-stamp")).toHaveClass(/rsvp-stamp--pressed/);
    await expect(page.locator("#rsvp-stamp")).toContainText("ยินดี");
    await page.click('label[for="attend-no"]');
    await expect(page.locator("#rsvp-stamp")).toContainText("เสียดายจัง");
  });

  test("the paper map draws its roads and opens the venue in Google Maps", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=details");
    const card = page.locator("#map-card");
    await expect(card).toBeVisible({ timeout: 10_000 });
    const nav = await page.locator("#map-navigate-btn").getAttribute("href");
    await expect(card).toHaveAttribute("href", nav);
    await expect(card).toContainText("34 กม.");
    await expect(page.locator(".map-credit")).toContainText("OpenStreetMap");
    await expect(page.locator("#details")).toBeInViewport(); // ?goto= has done its own scrolling
    // the road and its flowers are finished once the card has been scrolled by
    await page.locator(".map-credit").evaluate((e) => e.scrollIntoView({ block: "center" }));
    for (const road of await card.locator(".map-route-mask").all())
      await expect(road).toHaveCSS("stroke-dashoffset", /^0(px)?$/);
    await expect(card.locator(".map-flower").last()).toBeVisible();
    // every name fits on its paper tag, and every tag on the screen
    await page.evaluate(() => document.fonts.ready);
    const tags = await card.locator(".map-tag").evaluateAll((gs) => gs.map((g) => [g.querySelector("text"), g.querySelector("rect + rect")].map((e) => e.getBoundingClientRect().toJSON())));
    expect(tags).toHaveLength(3);
    for (const [words, tag] of tags) {
      expect(words.left).toBeGreaterThan(tag.left);
      expect(words.right).toBeLessThan(tag.right);
      expect(words.top).toBeGreaterThan(tag.top);
      expect(words.bottom).toBeLessThan(tag.bottom);
      expect(tag.left).toBeGreaterThanOrEqual(0);
      expect(tag.right).toBeLessThanOrEqual(page.viewportSize().width);
    }
  });

  test("iPhone: the tilt pill asks for motion access and never opens the envelope", async ({
    page,
  }, testInfo) => {
    await page.addInitScript(() => {
      window.__motionAsked = 0;
      window.DeviceOrientationEvent ??= function () {};
      DeviceOrientationEvent.requestPermission = async () => {
        window.__motionAsked++;
        return "granted";
      };
    });
    await mockGAS(page);
    await page.goto("/");
    await expect(page.locator("#envelope-overlay")).toBeVisible({
      timeout: 15_000,
    });
    const pill = page.locator("#env-tilt-btn");
    if (testInfo.project.name !== "mobile") {
      // desktop / Android: no pill (tilt follows the pointer / phone freely)
      await expect(pill).toBeHidden();
      return;
    }
    await expect(pill).toBeVisible({ timeout: 5_000 });
    await expect(pill).toContainText("เอียงมือถือดูซอง");
    await pill.click();
    await expect(pill).toBeHidden({ timeout: 3_000 });
    expect(await page.evaluate(() => window.__motionAsked)).toBe(1);
    // still the sealed envelope: the pill is not the tap that opens it
    await expect(page.locator(".env-letter--open")).toHaveCount(0);
    await expect(page.locator("#envelope-overlay")).toBeVisible();
  });
});
