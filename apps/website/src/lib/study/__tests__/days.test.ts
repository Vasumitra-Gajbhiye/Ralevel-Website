import { describe, expect, it } from "vitest";
import { addDays, daysBetween, dueWording, isTimeZone, localDay } from "../days";
import { streak } from "../streak";

describe("localDay", () => {
  it("uses the student's time zone", () => {
    const at = new Date("2026-12-21T20:30:00Z");
    expect(localDay(at, "UTC")).toBe("2026-12-21");
    expect(localDay(at, "Asia/Kolkata")).toBe("2026-12-22"); // 02:00 next day
    expect(localDay(at, "America/Los_Angeles")).toBe("2026-12-21");
  });

  it("splits at local midnight", () => {
    expect(localDay(new Date("2026-12-21T18:29:59Z"), "Asia/Kolkata")).toBe("2026-12-21");
    expect(localDay(new Date("2026-12-21T18:30:00Z"), "Asia/Kolkata")).toBe("2026-12-22");
    expect(localDay(new Date("2026-12-22T07:59:59Z"), "America/Los_Angeles")).toBe("2026-12-21");
    expect(localDay(new Date("2026-12-22T08:00:00Z"), "America/Los_Angeles")).toBe("2026-12-22");
  });
});

describe("isTimeZone", () => {
  it("accepts real IANA zones only", () => {
    expect(isTimeZone("Europe/London")).toBe(true);
    expect(isTimeZone("UTC")).toBe(true);
    expect(isTimeZone("Mars/Olympus")).toBe(false);
    expect(isTimeZone("")).toBe(false);
    expect(isTimeZone(undefined)).toBe(false);
    expect(isTimeZone("x".repeat(65))).toBe(false);
  });
});

describe("day keys", () => {
  it("counts and steps days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
  });
});

describe("streak", () => {
  const TODAY = "2026-12-21";
  it("counts back from today", () => {
    expect(streak(["2026-12-21", "2026-12-20", "2026-12-19"], TODAY)).toEqual({
      days: 3,
      studiedToday: true,
    });
  });

  it("stays alive from yesterday until today ends", () => {
    expect(streak(["2026-12-20", "2026-12-19"], TODAY)).toEqual({
      days: 2,
      studiedToday: false,
    });
  });

  it("stops at a gap", () => {
    expect(streak(["2026-12-21", "2026-12-19", "2026-12-18"], TODAY).days).toBe(1);
    expect(streak(["2026-12-19"], TODAY).days).toBe(0);
  });

  it("is zero with no study days", () => {
    expect(streak([], TODAY)).toEqual({ days: 0, studiedToday: false });
  });

  it("skips a day ahead of today after a time zone change", () => {
    expect(streak(["2026-12-22", "2026-12-21", "2026-12-20"], TODAY)).toEqual({
      days: 2,
      studiedToday: true,
    });
  });

  it("counts up to the 1000 days read", () => {
    const days = Array.from({ length: 1000 }, (_, i) => addDays(TODAY, -i));
    expect(streak(days, TODAY).days).toBe(1000);
  });
});

describe("dueWording", () => {
  const now = new Date("2026-12-21T09:00:00Z");
  it("names a time later today", () => {
    expect(dueWording(new Date("2026-12-21T18:00:00Z"), now, "UTC")).toBe("today at 6 pm");
    expect(dueWording(new Date("2026-12-21T18:30:00Z"), now, "UTC")).toBe("today at 6:30 pm");
  });

  it("says tomorrow or in N days, by local day", () => {
    expect(dueWording(new Date("2026-12-22T01:00:00Z"), now, "UTC")).toBe("tomorrow");
    expect(dueWording(new Date("2026-12-24T12:00:00Z"), now, "UTC")).toBe("in 3 days");
    // 20:00 UTC is already the 22nd in India.
    expect(dueWording(new Date("2026-12-21T20:00:00Z"), now, "Asia/Kolkata")).toBe("tomorrow");
  });
});
