import { test, expect } from "@playwright/test";
import { mockGAS } from "./helpers/mock-gas.js";

test.describe("RSVP — happy path", () => {
  test("submitting mails the reply and shows a personalized thank-you with calendar buttons", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-form")).toBeVisible({ timeout: 10_000 });

    await page.fill("#guest-name", "สมชาย");
    await page.click('label[for="attend-yes"]');
    await page.selectOption("#guest-count", "2");
    await page.click('button[type="submit"]');

    // The mail-away envelope animation plays (~4s), then the thank-you
    await expect(page.locator("#thank-you")).toBeVisible({ timeout: 8_000 });
    await expect(page.locator("#rsvp-form")).not.toBeVisible();
    // Personalized greeting + the attend variant offers both calendar buttons
    await expect(page.locator("#ty-heading")).toContainText("คุณสมชาย");
    await expect(page.locator("#ty-calendar")).toBeVisible();
    await expect(page.locator("#ty-gcal-btn")).toHaveAttribute(
      "href",
      /calendar\.google\.com/,
    );
    await expect(page.locator("#ty-ics-btn")).toBeVisible();
  });

  test("declining shows a warm thank-you without calendar buttons", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-form")).toBeVisible({ timeout: 10_000 });

    await page.fill("#guest-name", "สมปอง");
    await page.click('label[for="attend-no"]');
    await page.click('button[type="submit"]');

    await expect(page.locator("#thank-you")).toBeVisible({ timeout: 8_000 });
    await expect(page.locator("#ty-heading")).toContainText("คุณสมปอง");
    await expect(page.locator("#ty-calendar")).toBeHidden();
  });

  test("personalized thank-you persists after reload", async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-form")).toBeVisible({ timeout: 10_000 });

    await page.fill("#guest-name", "สมหญิง");
    await page.click('label[for="attend-yes"]');
    await page.selectOption("#guest-count", "1");
    await page.click('button[type="submit"]');
    await expect(page.locator("#thank-you")).toBeVisible({ timeout: 8_000 });

    await page.reload();
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#thank-you")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#rsvp-form")).not.toBeVisible();
    // No animation on reload — straight to the same personalized state
    await expect(page.locator("#ty-heading")).toContainText("คุณสมหญิง");
    await expect(page.locator("#ty-calendar")).toBeVisible();
  });
});

test.describe("RSVP — validation", () => {
  test.beforeEach(async ({ page }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-form")).toBeVisible({ timeout: 10_000 });
  });

  test("cannot submit with name field empty", async ({ page }) => {
    await page.click('label[for="attend-yes"]');
    await page.selectOption("#guest-count", "1");
    await page.click('button[type="submit"]');

    await expect(page.locator("#err-name")).toBeVisible();
    await expect(page.locator("#thank-you")).not.toBeVisible();
  });

  test("asks whether they are coming first, then only what that answer needs", async ({ page }) => {
    const height = (id) => page.locator(id).evaluate((e) => e.offsetHeight);
    expect(await height("#rsvp-rest")).toBe(0);
    // Enter in the name box cannot skip the question
    await page.fill("#guest-name", "ทดสอบ");
    await page.locator("#rsvp-form").evaluate((f) => f.requestSubmit());
    await expect(page.locator("#err-attend")).toBeVisible();
    await expect(page.locator("#thank-you")).not.toBeVisible();

    await page.click('label[for="attend-yes"]');
    await expect(page.locator("#err-attend")).toBeHidden();
    await expect.poll(() => height("#rsvp-coming")).toBeGreaterThan(150);
    await page.click('button[type="submit"]');
    await expect(page.locator("#err-count")).toBeVisible();
    await expect(page.locator("#guest-count")).toBeFocused();

    await page.click('label[for="attend-no"]');
    await expect.poll(() => height("#rsvp-coming")).toBe(0);
    await expect(page.locator("#guest-note")).toBeInViewport({ ratio: 0.1 });
  });

  test("the whole reply can be written with the keyboard", async ({ page }) => {
    await page.focus("#guest-name");
    await page.keyboard.type("Somchai");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(page.locator("#attend-yes")).toBeChecked();
    await page.keyboard.press("Tab");
    await expect(page.locator("#guest-count")).toBeFocused();
  });

  test("character counter updates as user types in note field", async ({
    page,
  }) => {
    await page.click('label[for="attend-no"]');
    await page.fill("#guest-note", "สวัสดี");
    const counter = page.locator("#rsvp-char-counter");
    await expect(counter).toContainText("6");
  });
});

test("an invite link fills in the guest's name", async ({ page }) => {
  await mockGAS(page);
  await page.goto(`/?goto=rsvp&to=${encodeURIComponent("คุณต้น")}`);
  await expect(page.locator("#guest-name")).toHaveValue("คุณต้น", { timeout: 10_000 });
});

test.describe("RSVP — deadline", () => {
  test("shows closed banner when past RSVP deadline", async ({ page }) => {
    await mockGAS(page, {
      config: {
        rsvp_deadline_iso: "2020-01-01",
        rsvp_deadline_display: "1 มกราคม 2563",
      },
    });
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-closed-banner")).toBeVisible({
      timeout: 10_000,
    });
  });
});

test.describe("RSVP — edge cases", () => {
  test("prevents double submission — button disabled after first click", async ({
    page,
  }) => {
    // Use a slow route so we can check button state while request is in-flight
    await page.route("**/script.google.com/**", async (route) => {
      if (route.request().method() === "POST") {
        await new Promise((r) => setTimeout(r, 500));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ok: true }),
        });
      } else {
        await route.fallback();
      }
    });
    await mockGAS(page);

    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-form")).toBeVisible({ timeout: 10_000 });
    await page.fill("#guest-name", "ทดสอบ");
    await page.click('label[for="attend-yes"]');
    await page.selectOption("#guest-count", "1");

    const submitBtn = page.locator('#rsvp-form button[type="submit"]');
    await submitBtn.click();
    await expect(submitBtn).toBeDisabled();
  });

  test("Thai and special characters in name are handled correctly", async ({
    page,
  }) => {
    await mockGAS(page);
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-form")).toBeVisible({ timeout: 10_000 });
    await page.fill("#guest-name", 'สมชาย & "ใจดี" <test>');
    await page.click('label[for="attend-yes"]');
    await page.selectOption("#guest-count", "1");
    await page.click('button[type="submit"]');

    await expect(page.locator("#thank-you")).toBeVisible({ timeout: 8_000 });
  });

  test("shows error state when server does not respond", async ({ page }) => {
    await mockGAS(page);
    // Override: abort POST requests (registered after mockGAS = higher priority)
    await page.route("**/script.google.com/**", (route) => {
      if (route.request().method() === "POST") {
        return route.abort("failed");
      }
      return route.fallback();
    });
    await page.goto("/?goto=rsvp");
    await expect(page.locator("#rsvp-form")).toBeVisible({ timeout: 10_000 });
    await page.fill("#guest-name", "ทดสอบ");
    await page.click('label[for="attend-yes"]');
    await page.selectOption("#guest-count", "1");
    await page.click('button[type="submit"]');

    // A failed send must never look like a sent reply
    await expect(page.locator("#rsvp-send-err")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator("#thank-you")).toBeHidden();
    await expect(page.locator('#rsvp-form button[type="submit"]')).toBeEnabled();
    await expect(page.locator("#guest-name")).toHaveValue("ทดสอบ");
    expect(
      await page.evaluate(() => localStorage.getItem("rsvp_submitted_v1")),
    ).toBeNull();
  });
});
