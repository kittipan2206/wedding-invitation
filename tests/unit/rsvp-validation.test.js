import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { initRsvp, stampAttendance } from "../../src/js/rsvp.js";

// Mock burstConfetti (imported inside rsvp.js)
vi.mock("../../src/js/confetti.js", () => ({ burstConfetti: vi.fn() }));

function setupRsvpDOM({ deadlineIso = "2099-12-31" } = {}) {
  window.__weddingConfig = {
    rsvp_deadline_iso: deadlineIso,
    rsvp_deadline_display: "31 ธันวาคม 2642",
  };

  document.body.innerHTML = `
    <div id="rsvp">
      <div id="rsvp-closed-banner" style="display:none">
        หมดเขต: <span id="rsvp-closed-date"></span>
      </div>
      <form id="rsvp-form">
        <input id="guest-name" type="text" />
        <span id="err-name" style="display:none">กรุณากรอกชื่อ</span>

        <div id="rsvp-rest"><div id="rsvp-coming"></div></div>
        <select id="guest-count">
          <option value="">เลือก...</option>
          <option value="1">1</option>
          <option value="2">2</option>
        </select>
        <span id="err-count" style="display:none">กรุณาเลือกจำนวน</span>

        <label><input type="radio" name="attendance" id="attend-yes" value="ยินดีเข้าร่วม" /> มา</label>
        <label><input type="radio" name="attendance" id="attend-no"  value="ไม่สะดวกเข้าร่วม" /> ไม่มา</label>
        <span id="err-attend" style="display:none">กรุณาเลือก</span>

        <input id="guest-contact" type="text" />
        <textarea id="guest-note" maxlength="300"></textarea>
        <span id="rsvp-char-counter">0 / 300 ตัวอักษร</span>

        <button type="submit">ส่ง RSVP</button>
        <p id="rsvp-send-err" style="display:none">ส่งไม่สำเร็จ</p>
      </form>
      <div id="thank-you" style="display:none">ขอบคุณ!</div>
    </div>`;
}

// ─── Validation — name ────────────────────────────────────────────────────────

describe("RSVP validation — name", () => {
  beforeEach(() => {
    setupRsvpDOM();
    initRsvp();
  });

  it("shows err-name when name is empty on submit", async () => {
    document.getElementById("guest-count").value = "1";
    document.getElementById("attend-yes").checked = true;
    document.querySelector("#rsvp-form button[type='submit']").click();
    await Promise.resolve();
    expect(document.getElementById("err-name").style.display).toBe("block");
  });

  it("shows err-name when name has fewer than 2 characters", async () => {
    document.getElementById("guest-name").value = "ก";
    document.getElementById("guest-count").value = "1";
    document.getElementById("attend-yes").checked = true;
    document.querySelector("#rsvp-form button[type='submit']").click();
    await Promise.resolve();
    expect(document.getElementById("err-name").style.display).toBe("block");
  });

  it("does not show err-name when name has 2+ characters", async () => {
    document.getElementById("guest-name").value = "สมชาย";
    document.getElementById("guest-count").value = "1";
    document.getElementById("attend-yes").checked = true;
    document.querySelector("#rsvp-form button[type='submit']").click();
    await Promise.resolve();
    expect(document.getElementById("err-name").style.display).toBe("none");
  });
});

// ─── Validation — attendance ─────────────────────────────────────────────────

describe("RSVP validation — attendance", () => {
  beforeEach(() => {
    setupRsvpDOM();
    initRsvp();
  });

  it("shows err-attend when no radio is selected", async () => {
    document.getElementById("guest-name").value = "สมชาย";
    document.getElementById("guest-count").value = "1";
    document.querySelector("#rsvp-form button[type='submit']").click();
    await Promise.resolve();
    expect(document.getElementById("err-attend").style.display).toBe("block");
  });

  it("does not show err-attend when a radio is selected", async () => {
    document.getElementById("guest-name").value = "สมชาย";
    document.getElementById("guest-count").value = "1";
    document.getElementById("attend-yes").checked = true;
    document.querySelector("#rsvp-form button[type='submit']").click();
    await Promise.resolve();
    expect(document.getElementById("err-attend").style.display).toBe("none");
  });
});

// ─── One question at a time ──────────────────────────────────────────────────

describe("RSVP — one question at a time", () => {
  const isOpen = (id) => document.getElementById(id).classList.contains("is-open");
  const choose = (id) => {
    const el = document.getElementById(id);
    el.checked = true;
    el.dispatchEvent(new Event("change"));
  };
  const submit = () => document.querySelector("#rsvp-form button[type='submit']").click();

  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue(new Response(null));
    setupRsvpDOM();
    initRsvp();
    document.getElementById("guest-name").value = "สมชาย";
  });
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("unfolds the rest with the answer, and the head count only for guests who come", () => {
    expect(isOpen("rsvp-rest")).toBe(false);
    expect(document.getElementById("rsvp-rest").inert).toBe(true);
    choose("attend-yes");
    expect(isOpen("rsvp-rest") && isOpen("rsvp-coming")).toBe(true);
    choose("attend-no");
    expect(isOpen("rsvp-rest")).toBe(true);
    expect(isOpen("rsvp-coming")).toBe(false);
    expect(document.getElementById("rsvp-coming").inert).toBe(true);
  });

  it("does not ask a guest who cannot come how many they are", async () => {
    choose("attend-yes");
    document.getElementById("guest-count").value = "2"; // changed their mind
    document.getElementById("guest-contact").value = "081";
    choose("attend-no");
    submit();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const sent = JSON.parse(fetch.mock.calls[0][1].body);
    expect(sent).toMatchObject({ การเข้าร่วม: "ไม่สะดวกเข้าร่วม", จำนวน: "0", ติดต่อ: "" });
  });

  it("still needs the head count from guests who come", async () => {
    choose("attend-yes");
    submit();
    await Promise.resolve();
    expect(document.getElementById("err-count").style.display).toBe("block");
    expect(document.getElementById("guest-count").getAttribute("aria-invalid")).toBe("true");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fills in the name an invite link was sent to", () => {
    window.history.replaceState(null, "", `/?to=${encodeURIComponent("คุณต้น")}`);
    setupRsvpDOM();
    initRsvp();
    expect(document.getElementById("guest-name").value).toBe("คุณต้น");
  });
});

// ─── Char counter ────────────────────────────────────────────────────────────

describe("RSVP — character counter", () => {
  beforeEach(() => {
    setupRsvpDOM();
    initRsvp();
  });

  it("counter updates as user types in note field", () => {
    const note = document.getElementById("guest-note");
    const counter = document.getElementById("rsvp-char-counter");
    note.value = "สวัสดี";
    note.dispatchEvent(new Event("input"));
    expect(counter.textContent).toContain("6");
  });

  it("counter starts at 0", () => {
    expect(document.getElementById("rsvp-char-counter").textContent).toContain(
      "0",
    );
  });
});

// ─── Deadline ────────────────────────────────────────────────────────────────

describe("RSVP — deadline", () => {
  it("shows closed banner when deadline has passed", () => {
    setupRsvpDOM({ deadlineIso: "2020-01-01" });
    initRsvp();
    expect(
      document.getElementById("rsvp-closed-banner").style.display,
    ).not.toBe("none");
  });

  it("hides the form entirely after deadline", () => {
    setupRsvpDOM({ deadlineIso: "2020-01-01" });
    initRsvp();
    expect(document.getElementById("rsvp-form").style.display).toBe("none");
  });

  it("does not show closed banner when deadline is in the future", () => {
    setupRsvpDOM({ deadlineIso: "2099-12-31" });
    initRsvp();
    expect(document.getElementById("rsvp-closed-banner").style.display).toBe(
      "none",
    );
  });
});

// ─── Already submitted ────────────────────────────────────────────────────────

describe("RSVP — localStorage persistence", () => {
  it("shows thank-you immediately when already submitted", () => {
    localStorage.setItem(
      "rsvp_submitted_v1",
      JSON.stringify({ name: "สมชาย", ts: Date.now() }),
    );
    setupRsvpDOM();
    initRsvp();
    expect(document.getElementById("thank-you").style.display).toBe("flex");
    expect(document.getElementById("rsvp-form").style.display).toBe("none");
  });

  it("shows form when not yet submitted", () => {
    setupRsvpDOM();
    initRsvp();
    // Form should not be hidden (display is "" or "block")
    expect(document.getElementById("rsvp-form").style.display).not.toBe("none");
    expect(document.getElementById("thank-you").style.display).toBe("none");
  });
});

// ─── Send failure ────────────────────────────────────────────────────────────

describe("RSVP — send failure", () => {
  function fillAndSubmit() {
    document.getElementById("guest-name").value = "สมชาย";
    document.getElementById("guest-count").value = "1";
    document.getElementById("attend-yes").checked = true;
    document.querySelector("#rsvp-form button[type='submit']").click();
  }

  it("does not thank or remember the guest when the send fails", async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    setupRsvpDOM();
    initRsvp();
    fillAndSubmit();
    await vi.waitFor(() =>
      expect(document.getElementById("rsvp-send-err").style.display).toBe(
        "block",
      ),
    );
    const btn = document.querySelector("#rsvp-form button[type='submit']");
    expect(btn.disabled).toBe(false);
    expect(btn.textContent).toBe("ส่ง RSVP");
    expect(localStorage.getItem("rsvp_submitted_v1")).toBeNull();
    expect(document.getElementById("guest-name").value).toBe("สมชาย");
  });

  it("remembers the guest once the send goes through", async () => {
    global.fetch = vi.fn().mockResolvedValue(new Response(null));
    setupRsvpDOM();
    initRsvp();
    fillAndSubmit();
    await vi.waitFor(() =>
      expect(localStorage.getItem("rsvp_submitted_v1")).toContain("สมชาย"),
    );
    expect(document.getElementById("rsvp-send-err").style.display).toBe("none");
  });
});

// ─── Rubber stamp ───────────────────────────────────────────────────────────

describe("RSVP — attendance stamp", () => {
  const stampDOM = () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div id="rsvp-stamp"><svg><text class="rsvp-stamp-text"></text></svg></div>`,
    );
    return document.getElementById("rsvp-stamp");
  };

  it("stamps the reply with the guest's choice", () => {
    setupRsvpDOM();
    const stamp = stampDOM();
    initRsvp();
    const yes = document.getElementById("attend-yes");
    yes.checked = true;
    yes.dispatchEvent(new Event("change"));
    expect(stamp.textContent).toBe("ยินดี ♡");
    expect(stamp.dataset.tone).toBe("yes");
    expect(stamp.classList.contains("rsvp-stamp--pressed")).toBe(true);
  });

  it("re-stamps when the choice changes", () => {
    setupRsvpDOM();
    const stamp = stampDOM();
    stampAttendance("ยินดีเข้าร่วม");
    stampAttendance("ไม่สะดวกเข้าร่วม");
    expect(stamp.textContent).toBe("เสียดายจัง");
    expect(stamp.dataset.tone).toBe("no");
  });
});
