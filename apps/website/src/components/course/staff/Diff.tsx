import { diffBodies, type DiffPart } from "@/lib/course/content/diff";
import type { Body } from "@/lib/course/content/types";
import Md, { InlineMd } from "./Md";

const CHANGE = { added: "New", removed: "Removed", changed: "Changed" };

/** One piece of text, marked so the change is clear without colour or sight. */
function Piece({ kind, md, block }: DiffPart) {
  const text = block ? <Md>{md}</Md> : <InlineMd>{md}</InlineMd>;
  if (kind === "same") return block ? <div className="text-slate-600">{text}</div> : <span>{text} </span>;
  const Tag = kind === "added" ? "ins" : "del";
  return (
    <Tag
      className={
        (block ? "block rounded-lg px-3 py-2 " : "mr-1 rounded px-1 py-0.5 ") +
        (kind === "added" ? "bg-emerald-50 text-emerald-950 no-underline " : "bg-rose-50 text-rose-950 ") +
        // A line through maths makes it unreadable, so removed blocks only carry a label.
        (kind === "removed" && !block ? "line-through decoration-rose-400" : "no-underline")
      }
    >
      <span className={block ? "mb-1 block text-xs font-semibold" : "sr-only"}>{kind === "added" ? "Added" : "Removed"} </span>
      {text}
    </Tag>
  );
}

/** Groups words that share a paragraph, so blocks can sit on their own lines. */
function lines(parts: readonly DiffPart[]) {
  const out: DiffPart[][] = [];
  let joins = false;
  parts.forEach((part, i) => {
    // The first part of a changed paragraph is marked as starting a line, but holds only some of its words.
    const next = parts[i + 1];
    const alone = part.block && (!next || next.block);
    if (joins && !part.block) out.at(-1)!.push(part);
    else out.push([alone ? part : { ...part, block: false }]);
    joins = !alone;
  });
  return out;
}

/** What changed between two versions, and nothing else. */
export default function Diff({ before, after }: { before: Body; after: Body }) {
  const fields = diffBodies(before, after);
  if (!fields.length) return <p className="text-sm text-slate-600">Nothing is different.</p>;
  return (
    <dl className="space-y-5 text-[15px]">
      {fields.map(({ key, label, change, parts }) => (
        <div key={key}>
          <dt className="mb-1.5 text-sm font-semibold text-slate-900">
            {label} <span className="ml-1 font-normal text-slate-500">{CHANGE[change]}</span>
          </dt>
          <dd className="space-y-2 leading-relaxed text-slate-700">
            {lines(parts).map((line, i) =>
              line.length === 1 && line[0].block ? (
                <Piece key={i} {...line[0]} />
              ) : (
                <p key={i} className="break-words">
                  {line.map((part, j) => (
                    <Piece key={j} {...part} />
                  ))}
                </p>
              ),
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
