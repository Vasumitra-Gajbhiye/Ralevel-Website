import Link from "next/link";
import { PiArrowLeftBold, PiMapTrifoldLight } from "react-icons/pi";

/**
 * What every "page not found" shows. Next sends these pages' code along with the layouts, so with every
 * page of the site. This one is drawn on the server and moves in CSS (globals.css, "not-found"), so it adds no script.
 */
export default function NotFoundPanel({ floating = false }: { floating?: boolean }) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-b from-[#081227] via-[#091b3a] to-[#0b1730] relative overflow-hidden text-white">
      {/* Slowly turning colours behind the card */}
      <div className="not-found-orbit absolute inset-0 pointer-events-none">
        <div
          className="absolute -top-24 -left-32 w-[520px] h-[520px] rounded-full opacity-30 blur-3xl"
          style={{ background: "linear-gradient(135deg,#6b4cff,#1fa6a6)" }}
        />
        <div
          className="absolute bottom-0 -right-24 w-[400px] h-[400px] rounded-full opacity-25 blur-2xl"
          style={{ background: "linear-gradient(180deg,#b46cff,#1fa6a6)" }}
        />
      </div>

      <div
        className={`${floating ? "not-found-float " : ""}relative z-10 w-[min(90%,700px)] px-8 py-14 rounded-3xl backdrop-blur-[10px] bg-[rgba(6,18,36,0.52)] border border-[rgba(255,255,255,0.08)] shadow-[0_20px_60px_rgba(3,8,20,0.6)] flex flex-col items-center text-center`}
      >
        <h1
          className="text-[clamp(56px,10vw,100px)] font-extrabold leading-none tracking-tight"
          style={{
            textShadow: "0 0 20px rgba(31,166,166,0.35)",
            fontFamily: "'Poppins', system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial",
          }}
        >
          404
        </h1>

        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-white/95">Page Not Found</h2>

        <p className="mt-3 text-base text-slate-300/90 max-w-md leading-relaxed">
          Seems like you took a wrong turn — but don’t worry! Even A Level students get lost sometimes. Let’s get you
          back on track.
        </p>

        <div className="not-found-pulse mt-8">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-white text-sm bg-gradient-to-b from-[#1fa6a6]/95 to-[#168c8c]/95 shadow-lg hover:brightness-110 transition"
          >
            <PiArrowLeftBold aria-hidden size={16} /> Go Back Home
          </Link>
        </div>

        {/* a map, for whoever took the wrong turn */}
        <div className="not-found-sway absolute -bottom-10 right-10">
          <div className="w-36 h-28 rounded-xl border border-[rgba(255,255,255,0.05)] bg-[rgba(255,255,255,0.03)] shadow-[0_8px_24px_rgba(6,18,36,0.5)] flex items-center justify-center">
            <PiMapTrifoldLight aria-hidden size={48} className="text-white/85" />
          </div>
        </div>
      </div>

      <div className="absolute bottom-6 w-full flex justify-center">
        <p className="text-sm text-slate-400/60">
          Can’t find what you’re looking for?{" "}
          <Link href="/resources" className="underline decoration-teal-400/40 hover:text-teal-300">
            Explore our resources
          </Link>
        </p>
      </div>
    </div>
  );
}
