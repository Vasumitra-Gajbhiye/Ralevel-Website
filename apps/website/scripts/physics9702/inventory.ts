type Course = { board: string; level: string; code: string };
type Legacy = Course & { id: string; chapterSlug: string; topicId: string };
type Topic = Legacy & { slug: string; detailedNotesMarkdown: string; quickRevisionMarkdown: string };
type Question = Legacy & {
  topicSlug: string; stem: string;
  // Only synthetic fixtures have verified mappings today.
  mapping?: { outline: string; revision: number; years: string; point: string };
};
type Outline = Course & {
  id: string; revision: number; years: string; reviewed: boolean;
  topics: { id: string; points: { id: string }[] }[];
};
type Deck = { slug: string; live: { board: string; level: string; topic: string; cardCount: number } };
export type Input = { topics: Topic[]; questions: Question[]; outlines: Outline[]; decks: Deck[] };

const order = new Intl.Collator("en", { numeric: true });
const course = (r: Course) => [r.board, r.level, r.code].join("/");
const identity = (r: Legacy) => [course(r), r.topicId].join("/");
const normalize = (s: string) => (s || "").trim().replace(/\s+/g, " ").toLowerCase();

export function inventory(input: Input) {
  const issues: string[] = [];
  const groups = new Map<string, number>();
  const seen = new Set<string>();
  const objectives = new Map<string, number>();
  const count = (key: string) => groups.set(key, (groups.get(key) ?? 0) + 1);
  function inspect(key: string, ref: string, content: string[]) {
    if (seen.has(key)) issues.push("duplicate " + ref);
    seen.add(key);
    if (content.some(s => !normalize(s))) issues.push("empty " + ref);
    if (content.some(s => /\b(demo|lorem ipsum|placeholder|sample question|PENDING_IMAGE_URL)\b/i.test(s)))
      issues.push("demo candidate " + ref);
  }
  function checkOrder(ids: string[], ref: string) {
    ids.forEach((id, i) => {
      if (i && order.compare(ids[i - 1], id) > 0) issues.push("out-of-order " + ref + "/" + id);
    });
  }

  // Only approved outlines have an authored sequence. Database insertion
  // order is not a curriculum order for published topics or questions.
  for (const o of input.outlines) {
    const scope = [course(o), o.years, "approved", o.reviewed ? "review recorded" : "review unknown"].join("/");
    const version = [o.id, o.revision, o.years].join("/");
    count(scope);
    inspect(course(o) + "/" + o.years, version, [o.years, o.topics.length ? o.id : ""]);
    if (!o.reviewed) issues.push("uncertain review " + version);
    checkOrder(o.topics.map(t => t.id), version);
    for (const t of o.topics) {
      const ref = version + "/" + t.id;
      inspect(ref, ref, [t.points.length ? t.id : ""]);
      checkOrder(t.points.map(p => p.id), ref);
      for (const p of t.points) {
        const key = version + "/" + p.id;
        inspect("point/" + key, key, [p.id]);
        if (!p.id.startsWith(t.id + ".")) issues.push("orphan point " + key);
        objectives.set(key, 0);
        count(scope + "/" + t.id + "/" + p.id.split(".").slice(0, 2).join(".") + "/points");
      }
    }
  }
  // Mirror getSubjectTopics' string sort, then compare with numeric syllabus order.
  for (const key of new Set(input.topics.map(course))) {
    const ids = input.topics.filter(t => course(t) === key).map(t => t.topicId).sort();
    const expected = [...ids].sort(order.compare);
    ids.forEach((id, i) => {
      if (id !== expected[i]) issues.push("out-of-order course " + key + "/" + id);
    });
  }
  for (const r of [...input.topics, ...input.questions]) {
    const prefix = course(r) + "/edition unknown/" + r.chapterSlug + "/" + r.topicId;
    const question = "stem" in r;
    const kind = question ? "mcq" : "topic";
    const ref = kind + "/" + r.id;
    count(prefix + "/" + kind + "/published/review unknown");
    issues.push("uncertain edition and review " + ref);
    if (question) {
      inspect(identity(r) + "/" + normalize(r.stem), ref, [r.stem, r.topicSlug]);
      if (!input.topics.some(t => identity(t) === identity(r) &&
        t.chapterSlug === r.chapterSlug && t.slug === r.topicSlug)) issues.push("orphan " + ref);
      const m = r.mapping;
      const point = m && [m.outline, m.revision, m.years, m.point].join("/");
      if (point && objectives.has(point)) objectives.set(point, objectives.get(point)! + 1);
      else issues.push("unmapped " + ref);
    } else {
      inspect(identity(r), ref, [r.slug, r.chapterSlug, r.topicId]);
      for (const [view, body] of [["full", r.detailedNotesMarkdown], ["quick", r.quickRevisionMarkdown]]) {
        inspect(ref + "/" + view, ref + "/" + view, [body]);
      }
    }
  }
  for (const { slug, live } of input.decks) {
    const ref = "deck/" + slug;
    count([live.board, live.level, "code unknown", "edition unknown", live.topic, "live"].join("/"));
    inspect(ref, ref, [slug, live.cardCount ? live.topic : ""]);
    issues.push("uncertain course association " + ref);
  }
  const sorted = (map: Map<string, number>) =>
    Object.fromEntries([...map].sort(([a], [b]) => order.compare(a, b)));
  return {
    topics: input.topics.length, mcqs: input.questions.length,
    approvedOutlines: input.outlines.length, livePhysicsDecks: input.decks.length,
    counts: sorted(groups), verifiedMcqsPerObjective: sorted(objectives), issues: issues.sort(),
  };
}
