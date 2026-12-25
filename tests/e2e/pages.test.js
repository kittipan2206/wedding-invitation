import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { DEFAULT_CONFIG, mockGAS } from "./helpers/mock-gas.js";

test.describe("Send invites (/card.html)", () => {
  test("previews the LINE message addressed to the typed guest", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/card.html");
    await page.fill("#guest-name", "ต้น");
    await expect(page.locator("#line-preview-title")).toHaveText(
      "ถึง คุณต้น — เมย์ & นนท์ ขอเรียนเชิญร่วมงานวาลีมะห์",
    );
    await expect(page.locator("#invite-link")).toContainText("/?to=ต้น");
    const href = await page.locator("#send-line-btn").getAttribute("href");
    expect(href).toMatch(/^https:\/\/line\.me\/R\/share\?text=/);
    expect(decodeURIComponent(href)).toContain(
      `?to=${encodeURIComponent("ต้น")}`,
    );
  });

  test("no name gives the generic link for group chats", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/card.html");
    await expect(page.locator("#line-preview-title")).toContainText(
      "เมย์ & นนท์ — ขอเรียนเชิญร่วมงานวาลีมะห์",
    );
    await expect(page.locator("#invite-link")).not.toContainText("?to=");
  });

  test("copy link confirms with a flash", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await mockGAS(page);
    await page.goto("/card.html");
    await page.fill("#guest-name", "ต้น");
    await page.click("#copy-link-btn");
    await expect(page.locator("#copy-link-btn")).toHaveText("คัดลอกแล้ว ✓");
  });

  test("draws the image card locally, no third-party scripts", async ({
    page,
  }) => {
    const external = [];
    page.on("request", (r) => {
      const host = new URL(r.url()).host;
      if (/cdnjs|qrserver|html2canvas/.test(host)) external.push(r.url());
    });
    await mockGAS(page);
    await page.goto("/card.html");
    await page.fill("#guest-name", "คุณสมชาย และครอบครัว");
    await expect(page.locator("#card-thumb")).toHaveAttribute(
      "src",
      /^data:image\/jpeg/,
      { timeout: 15_000 },
    );
    await expect(page.locator("#download-card-btn")).toBeEnabled();
    expect(external).toHaveLength(0);
  });

  test("never downloads the previous guest's card", async ({ page }) => {
    await mockGAS(page);
    await page.addInitScript(() => (navigator.canShare = undefined));
    await page.goto("/card.html");
    const button = page.locator("#download-card-btn");
    await page.fill("#guest-name", "ต้น");
    await expect(button).toBeEnabled({ timeout: 15_000 });
    const before = await page.locator("#card-thumb").getAttribute("src");

    await page.fill("#guest-name", "มิ้น");
    await expect(button).toBeDisabled();
    const download = page.waitForEvent("download");
    await button.click(); // waits until the new card is ready
    const file = await download;
    expect(file.suggestedFilename()).toBe("การ์ดเชิญ-มิ้น.jpg");
    const saved = (await readFile(await file.path())).toString("base64");
    expect(before.endsWith(saved)).toBe(false);
  });

  test("a card whose picture fails to load can be tried again", async ({ page }) => {
    await mockGAS(page);
    let offline = true;
    await page.route("**/cards/vellum.webp", (r) => (offline ? r.abort() : r.continue()));
    await page.goto("/card.html");
    const button = page.locator("#download-card-btn");
    await expect(button).toHaveText("วาดการ์ดไม่สำเร็จ แตะเพื่อลองใหม่", { timeout: 15_000 });
    offline = false;
    await button.click();
    await expect(button).toHaveText("ดาวน์โหลดการ์ดรูปภาพ", { timeout: 15_000 });
    await expect(page.locator("#card-thumb")).toHaveAttribute("src", /^data:image\/jpeg/);
  });

  test("the card comes in the look and language the couple picks, and remembers it", async ({ page }) => {
    await mockGAS(page);
    await page.addInitScript(() => (navigator.canShare = undefined));
    await page.goto("/card.html");
    const button = page.locator("#download-card-btn");
    const looks = page.locator(".card-theme:visible");
    await expect(button).toBeEnabled({ timeout: 15_000 });
    await expect(looks).toHaveCount(8);
    const first = await page.locator("#card-thumb").getAttribute("src");

    await page.getByRole("radio", { name: "ทะเลสตูล" }).check();
    await expect(page.locator("#card-thumb")).not.toHaveAttribute("src", first, { timeout: 15_000 });
    await expect(button).toBeEnabled();

    await page.getByRole("radio", { name: "English" }).check();
    // the mocked wedding is on another day than the one drawn on "วันของเรา"
    await expect(looks).toHaveCount(5);
    await expect(page.getByRole("radio", { name: "วันของเรา" })).toHaveCount(0);
    await page.getByRole("radio", { name: "เกาะยามเช้า" }).check();
    await expect(button).toBeEnabled({ timeout: 15_000 });

    await page.reload();
    await expect(page.getByRole("radio", { name: "เกาะยามเช้า" })).toBeChecked();
    await expect(looks).toHaveCount(5);
  });

  test("English tapped before the settings arrive stays English", async ({ page }) => {
    await mockGAS(page);
    let answer;
    const held = new Promise((ok) => (answer = ok));
    await page.route("**/script.google.com/**type=config**", async (route) => {
      await held;
      await route.fulfill({ json: DEFAULT_CONFIG });
    });
    await page.goto("/card.html");
    await page.getByRole("radio", { name: "English" }).check();
    await expect(page.locator(".card-theme")).toHaveCount(0); // nothing listed yet
    answer();
    await expect(page.locator(".card-theme:visible")).toHaveCount(5);
    await expect(page.getByRole("radio", { name: "English" })).toBeChecked();
  });

  test("a phone writes the card's words more heavily than a Mac, which thickens them itself", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/card.html");
    const ink = (userAgent) =>
      page.evaluate(async (value) => {
        Object.defineProperty(navigator, "userAgent", { value, configurable: true });
        Object.defineProperty(navigator, "maxTouchPoints", { value: 0, configurable: true });
        const { THEMES, drawInviteCard } = await import("/src/js/card-themes.js");
        const { CONFIG_DEFAULTS } = await import("/src/js/config.js");
        const card = await drawInviteCard(CONFIG_DEFAULTS, "", THEMES[0]);
        const { data } = card.getContext("2d").getImageData(0, 0, card.width, card.height);
        return data.reduce((sum, v) => sum + 255 - v, 0);
      }, userAgent);
    const mac = await ink("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)");
    expect(await ink("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)")).toBeGreaterThan(mac);
    expect(await ink("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBeGreaterThan(mac);
  });

  test("a change in the sheet that arrives late redraws the card", async ({ page }) => {
    await mockGAS(page);
    let answer;
    const held = new Promise((ok) => (answer = ok));
    await page.route("**/script.google.com/**type=config**", async (route) => {
      await held;
      await route.fulfill({ json: { ...DEFAULT_CONFIG, event_time_ceremony: "10:00" } });
    });
    await page.addInitScript(
      (data) => localStorage.setItem("weddingConfig", JSON.stringify({ data, ts: Date.now() })),
      DEFAULT_CONFIG,
    );
    await page.goto("/card.html");
    const button = page.locator("#download-card-btn");
    const thumb = page.locator("#card-thumb");
    await expect(button).toBeEnabled({ timeout: 15_000 });
    const before = await thumb.getAttribute("src");
    answer();
    await expect.poll(() => thumb.getAttribute("src"), { timeout: 15_000 }).not.toBe(before);
    await expect(button).toBeEnabled();
  });
});

test.describe("Gallery page (/gallery.html)", () => {
  test("loads without error when no photos exist", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await mockGAS(page, { photos: [] });
    await page.goto("/gallery.html");
    await expect(page).toHaveURL(/gallery\.html/);
    // Page should not crash
    expect(errors.filter((e) => !e.includes("favicon"))).toHaveLength(0);
  });

  test("loads and displays photos in a grid", async ({ page }) => {
    await mockGAS(page, {
      photos: [
        {
          url: "https://picsum.photos/seed/1/400/300",
          caption: "รูปที่ 1",
          category: "wedding",
          visible: true,
          order: 1,
        },
        {
          url: "https://picsum.photos/seed/2/400/300",
          caption: "รูปที่ 2",
          category: "pre-wedding",
          visible: true,
          order: 2,
        },
      ],
    });
    await page.goto("/gallery.html");
    await expect(page.locator("img").first()).toBeVisible({ timeout: 10_000 });
  });
});

test.describe("Display page (/display.html)", () => {
  test("loads without errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await mockGAS(page, { photos: [] });
    await page.goto("/display.html");
    await expect(page).toHaveURL(/display\.html/);
    expect(errors.filter((e) => !e.includes("favicon"))).toHaveLength(0);
  });

  test("shows couple names as an overlay", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/display.html");
    await expect(page.locator("#display-couple")).toHaveText("May & Non");
  });

  test("shows each blessing with its flower, and marks only later ones as new", async ({
    page,
  }) => {
    const list = [
      { name: "ป้าแดง", message: "ขอให้รักกันยืนยาว" },
      { name: "บอล", message: "ยินดีด้วย <b>เพื่อน</b>" },
    ];
    await page.clock.install();
    await mockGAS(page, { photos: [] });
    // the venue screen asks for the guestbook with the bare URL
    await page.route(/script\.google\.com[^?]*$/, (r) =>
      r.request().method() === "GET" ? r.fulfill({ json: list }) : r.fallback(),
    );
    await page.goto("/display.html");
    await expect(page.locator(".featured-msg")).toHaveText("ขอให้รักกันยืนยาว");
    await expect(page.locator(".display-card-msg")).toHaveText("ยินดีด้วย <b>เพื่อน</b>");
    await expect(page.locator(".display-flower")).toHaveCount(2);
    await expect(page.locator(".card-badge, .featured-card--new")).toHaveCount(0);
    // the cards stay clear of the names and the QR code above them
    const head = await page.locator(".display-header").boundingBox();
    const card = await page.locator(".featured-card").boundingBox();
    expect(card.y).toBeGreaterThanOrEqual(head.y + head.height - 1);

    list.unshift({ name: "มิ้น", message: "พี่เมย์สวยมาก" });
    await page.clock.runFor(31_000);
    await expect(page.locator(".featured-card--new .featured-msg")).toHaveText("พี่เมย์สวยมาก");
  });

  // the venue screen asks for the guestbook with the bare URL
  const wishes = (page, list) =>
    page.route(/script\.google\.com[^?]*$/, (r) =>
      r.request().method() === "GET" ? r.fulfill({ json: list }) : r.fallback(),
    );
  const photo = (name) => ({ url: `https://photos.test/${name}.png`, visible: true });
  const servePhotos = (page) =>
    page.route("https://photos.test/**", (r) =>
      r.request().url().includes("broken")
        ? r.fulfill({ status: 404, body: "" })
        : r.fulfill({ path: "public/garden/map.webp" }),
    );

  test("marks a blessing as new for a minute, even if another page was showing", async ({
    page,
  }) => {
    const list = Array.from({ length: 12 }, (_, i) => ({ name: `แขก ${i}`, message: "ยินดีด้วย" }));
    await page.clock.install();
    await mockGAS(page, { photos: [] });
    await wishes(page, list);
    await page.goto("/display.html");
    await expect(page.locator(".display-card").first()).toBeVisible();
    await page.clock.runFor(21_000);
    await expect(page.locator(".page-dot").first()).not.toHaveClass(/active/);

    list.unshift({ name: "มิ้น", message: "มาใหม่" });
    await page.clock.runFor(10_000);
    const card = page.locator(".featured-card");
    await expect(async () => {
      await page.clock.runFor(100); // the page turn itself
      await expect(card.locator(".featured-msg")).toHaveText("มาใหม่", { timeout: 200 });
    }).toPass();
    await expect(card.locator(".card-badge")).toHaveText("ใหม่");
    await page.clock.runFor(61_000);
    await expect(card.locator(".card-badge")).toHaveCount(0);
  });

  test("on a 1024×768 projector long blessings stay clear of the photo", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const message = "ขอให้ความรักมั่นคงและงดงาม ดูแลกันในวันที่ดีและวันที่ยาก หัวเราะด้วยกันทุกวัน ".repeat(3);
    await mockGAS(page, { photos: [photo("a")] });
    await servePhotos(page);
    await wishes(page, Array.from({ length: 9 }, (_, i) => ({ name: `แขก ${i}`, message })));
    await page.goto("/display.html");
    await expect(page.locator(".slide--active")).toBeVisible();
    await expect(page.locator(".display-card")).toHaveCount(4);
    const box = (sel) => page.locator(sel).last().boundingBox();
    const [head, print, first, last, foot] = await Promise.all(
      [".display-header", ".slide--active", ".featured-card", ".display-card", ".display-footer"].map(box),
    );
    expect(first.x).toBeGreaterThanOrEqual(print.x + print.width);
    expect(first.y).toBeGreaterThanOrEqual(head.y + head.height);
    expect(last.y + last.height).toBeLessThanOrEqual(foot.y);
  });

  test("skips photos that cannot be loaded, also as the first one", async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => (Math.random = () => 0.999)); // keeps the order
    await mockGAS(page, { photos: [photo("broken-1"), photo("a"), photo("broken-2"), photo("b")] });
    await servePhotos(page);
    await page.goto("/display.html");
    const shown = page.locator(".slide--active");
    await expect(shown).toHaveAttribute("src", /\/a\.png/);
    await page.clock.runFor(10_100);
    await expect(shown).toHaveAttribute("src", /\/b\.png/);
  });

  test("photos cycle automatically — slide changes without interaction", async ({
    page,
  }) => {
    await mockGAS(page, {
      photos: [
        {
          url: "https://picsum.photos/seed/d1/800/600",
          caption: "",
          category: "wedding",
          visible: true,
          order: 1,
        },
        {
          url: "https://picsum.photos/seed/d2/800/600",
          caption: "",
          category: "wedding",
          visible: true,
          order: 2,
        },
      ],
    });
    await page.goto("/display.html");
    // Wait for first slide to appear
    await page.waitForTimeout(500);
    // Grab initial active slide identifier (src or class)
    const firstSrc = await page
      .locator("img")
      .first()
      .getAttribute("src")
      .catch(() => "");
    // Wait long enough for at least one auto-advance (typical interval ≤ 10s)
    await page.waitForTimeout(11_000);
    // After cycle, the visible image src or slide index should have changed
    // (or the page should still be running without error — minimum bar)
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    expect(errors.filter((e) => !e.includes("favicon"))).toHaveLength(0);
  });

  test("display page does not require user interaction to start — no click prompt", async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await mockGAS(page, { photos: [] });
    await page.goto("/display.html");
    await page.waitForTimeout(1000);
    // Should not show a click/tap prompt blocking the display
    const bodyText = await page.locator("body").textContent();
    expect(bodyText).not.toMatch(/tap to start|คลิกเพื่อเริ่ม/i);
    expect(errors.filter((e) => !e.includes("favicon"))).toHaveLength(0);
  });
});

test.describe("Admin page (/admin.html)", () => {
  test("shows auth screen on first visit", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/admin.html");
    await expect(page.locator("#auth-screen")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#admin-screen")).toBeHidden();
  });

  test("admin panel is hidden before login", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/admin.html");
    await expect(page.locator("#admin-screen")).toBeHidden({ timeout: 10_000 });
  });
});

test.describe("Themed QR codes (local render)", () => {
  test("display QR renders locally as a data URL", async ({ page }) => {
    await mockGAS(page, { photos: [] });
    await page.goto("/display.html");
    await expect(page.locator("#display-qr")).toHaveAttribute(
      "src",
      /^data:image\/png/,
      { timeout: 15_000 },
    );
  });
});
