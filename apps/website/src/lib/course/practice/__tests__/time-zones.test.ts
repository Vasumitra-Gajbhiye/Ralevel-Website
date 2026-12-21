// A student's day is their own. The same moment is a different day for two
// students, and a day is not always 24 hours long.
import { describe, expect, it } from "vitest";
import { addDays, localDay } from "@/lib/study/days";
import { followUp, isDue, kindOf, type AttemptFacts } from "../follow-up";

const AUCKLAND = "Pacific/Auckland";
const LA = "America/Los_Angeles";
const HOUR = 60 * 60 * 1000;

/** An answer given at an instant, on the student's own local day. */
const at = (question: string, correct: boolean, when: string, zone: string, extra: Partial<AttemptFacts> = {}): AttemptFacts => ({
  question,
  correct,
  hint: false,
  at: Date.parse(when),
  day: localDay(new Date(when), zone),
  ...extra,
});

describe("one instant, two students", () => {
  const instant = "2026-12-21T20:00:00Z";

  it("is a different local day in Auckland and Los Angeles", () => {
    expect(localDay(new Date(instant), AUCKLAND)).toBe("2026-12-22"); // 09:00 NZDT
    expect(localDay(new Date(instant), LA)).toBe("2026-12-21"); // 12:00 PST
    expect(localDay(new Date(instant), "UTC")).toBe("2026-12-21");
  });

  it("gives each student their own due day for the same miss", () => {
    expect(followUp([at("a", false, instant, AUCKLAND)])).toMatchObject({ missedOn: "2026-12-22", due: "2026-12-23" });
    expect(followUp([at("a", false, instant, LA)])).toMatchObject({ missedOn: "2026-12-21", due: "2026-12-22" });
  });

  it("makes the check due for one student and not the other, an hour later", () => {
    const miss = "2026-12-21T10:00:00Z"; // Auckland 23:00 on the 21st, Los Angeles 02:00 on the 21st
    const later = "2026-12-21T12:00:00Z"; // Auckland 01:00 on the 22nd, Los Angeles 04:00 on the 21st
    const auckland = followUp([at("a", false, miss, AUCKLAND)]);
    const la = followUp([at("a", false, miss, LA)]);
    expect(isDue(auckland, localDay(new Date(later), AUCKLAND))).toBe(true);
    expect(isDue(la, localDay(new Date(later), LA))).toBe(false);
  });

  it("clears for one student and not the other on the same two instants", () => {
    const miss = "2026-12-21T10:00:00Z";
    const next = "2026-12-21T12:00:00Z";
    for (const [zone, status] of [[AUCKLAND, "cleared"], [LA, "open"]] as const) {
      expect(followUp([at("a", false, miss, zone), at("b", true, next, zone)])?.status, zone).toBe(status);
    }
  });

  it("calls the later answer delayed for one student and first for the other", () => {
    const miss = "2026-12-21T10:00:00Z";
    const next = new Date("2026-12-21T12:00:00Z");
    expect(kindOf([at("a", false, miss, AUCKLAND)], { question: "b", day: localDay(next, AUCKLAND) })).toBe("delayed");
    expect(kindOf([at("a", false, miss, LA)], { question: "b", day: localDay(next, LA) })).toBe("first");
  });
});

describe("a day that isn't 24 hours", () => {
  it("is 23 hours long when Los Angeles springs forward", () => {
    // Clocks went forward at 02:00 on 14 March 2027.
    expect(localDay(new Date("2027-03-14T07:59:59Z"), LA)).toBe("2027-03-13");
    expect(localDay(new Date("2027-03-14T08:00:00Z"), LA)).toBe("2027-03-14");
    expect(localDay(new Date("2027-03-15T06:59:59Z"), LA)).toBe("2027-03-14");
    expect(localDay(new Date("2027-03-15T07:00:00Z"), LA)).toBe("2027-03-15");
  });

  it("is next-day 23 hours later after a spring-forward day", () => {
    const miss = new Date("2027-03-14T08:30:00Z"); // 00:30 PST on the 14th
    const check = new Date(miss.getTime() + 23 * HOUR); // 00:30 PDT on the 15th
    const state = followUp([at("a", false, miss.toISOString(), LA)]);
    expect(state?.due).toBe("2027-03-15");
    expect(isDue(state, localDay(check, LA))).toBe(true);
    // One minute earlier is still the 14th.
    expect(isDue(state, localDay(new Date(check.getTime() - 31 * 60 * 1000), LA))).toBe(false);
  });

  it("is 25 hours long when Los Angeles falls back", () => {
    // Clocks went back at 02:00 on 1 November 2026.
    expect(localDay(new Date("2026-11-01T08:59:59Z"), LA)).toBe("2026-11-01");
    expect(localDay(new Date("2026-11-01T09:00:00Z"), LA)).toBe("2026-11-01");
    expect(localDay(new Date("2026-11-02T07:59:59Z"), LA)).toBe("2026-11-01");
    expect(localDay(new Date("2026-11-02T08:00:00Z"), LA)).toBe("2026-11-02");
  });

  it("is not next-day 24 hours later on a fall-back day", () => {
    const miss = new Date("2026-11-01T07:30:00Z"); // 00:30 PDT on the 1st
    const sameDay = new Date(miss.getTime() + 24 * HOUR); // 23:30 PST, still the 1st
    const state = followUp([at("a", false, miss.toISOString(), LA)]);
    expect(state?.due).toBe("2026-11-02");
    expect(localDay(sameDay, LA)).toBe("2026-11-01");
    expect(isDue(state, localDay(sameDay, LA))).toBe(false);
    // An answer then is a same-day answer: it can't clear the idea.
    expect(followUp([at("a", false, miss.toISOString(), LA), at("b", true, sameDay.toISOString(), LA)])?.status).toBe("open");
    expect(followUp([at("a", false, miss.toISOString(), LA), at("b", true, new Date(sameDay.getTime() + HOUR).toISOString(), LA)])?.status).toBe("cleared");
  });

  it("follows Auckland's clocks, which go the other way", () => {
    // Forward at 02:00 on 27 September 2026, back at 03:00 on 4 April 2027.
    expect(localDay(new Date("2026-09-26T11:59:59Z"), AUCKLAND)).toBe("2026-09-26");
    expect(localDay(new Date("2026-09-26T12:00:00Z"), AUCKLAND)).toBe("2026-09-27");
    expect(localDay(new Date("2026-09-27T10:59:59Z"), AUCKLAND)).toBe("2026-09-27");
    expect(localDay(new Date("2026-09-27T11:00:00Z"), AUCKLAND)).toBe("2026-09-28");
    expect(localDay(new Date("2027-04-03T10:59:59Z"), AUCKLAND)).toBe("2027-04-03");
    expect(localDay(new Date("2027-04-03T11:00:00Z"), AUCKLAND)).toBe("2027-04-04");
    expect(localDay(new Date("2027-04-04T11:59:59Z"), AUCKLAND)).toBe("2027-04-04");
    expect(localDay(new Date("2027-04-04T12:00:00Z"), AUCKLAND)).toBe("2027-04-05");
  });

  it("keeps the due day a calendar day, whatever the clocks do", () => {
    for (const miss of ["2027-03-13T20:00:00Z", "2026-11-01T01:00:00Z", "2026-12-31T23:00:00Z"]) {
      for (const zone of [LA, AUCKLAND, "UTC"]) {
        const state = followUp([at("a", false, miss, zone)])!;
        expect(state.due, `${miss} ${zone}`).toBe(addDays(state.missedOn, 1));
      }
    }
  });

  it("changes year with the student, not with the server", () => {
    const instant = new Date("2026-12-31T12:00:00Z");
    expect(localDay(instant, AUCKLAND)).toBe("2027-01-01");
    expect(localDay(instant, LA)).toBe("2026-12-31");
    expect(followUp([at("a", false, instant.toISOString(), AUCKLAND)])?.due).toBe("2027-01-02");
    expect(followUp([at("a", false, instant.toISOString(), LA)])?.due).toBe("2027-01-01");
  });
});
