import { PiCheckBold } from "react-icons/pi";

/**
 * The circle beside a page or lesson: empty, open now, or done. The tick is a
 * shape as well as a colour, and is said in words for a screen reader.
 */
export default function Tick({ done, current = false, className = "" }: { done: boolean; current?: boolean; className?: string }) {
  return (
    <>
      <span
        aria-hidden
        className={
          "relative z-10 grid size-5 shrink-0 place-items-center rounded-full border-2 motion-safe:transition-colors motion-safe:duration-200 " +
          (done ? "border-emerald-600 bg-emerald-600 text-white " : current ? "border-sky-600 bg-white " : "border-slate-300 bg-white ") +
          className
        }
      >
        {done ? <PiCheckBold aria-hidden size={13} /> : current ? <span className="size-2 rounded-full bg-sky-600" /> : null}
      </span>
      {done && <span className="sr-only">Done: </span>}
    </>
  );
}
