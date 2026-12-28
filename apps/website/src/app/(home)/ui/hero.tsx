import StudySearch from "@/components/study/StudySearch";
import type { StudyCatalogue } from "@/lib/study-catalogue";
import desk640 from "./study-desk/640.webp";
import desk828 from "./study-desk/828.webp";
import desk1080 from "./study-desk/1080.webp";
import desk1440 from "./study-desk/1440.webp";
import desk1636 from "./study-desk/1636.webp";

// public/study-desk.webp resized at webp quality 75. Imported, so they are
// served as hashed static files: browsers and Cloudflare may keep them for a
// year, and the server never has to resize anything.
const desk = [desk640, desk828, desk1080, desk1440, desk1636];

// From 640px the picture is 72% of the card, 818px at most. On phones it is
// drawn about 466px wide, but it is half faded under the gradient, so 360px
// saves a third of the bytes with no difference to see.
const deskSizes = "(min-width: 1200px) 818px, (min-width: 640px) calc(72vw - 46px), 360px";

export default function Hero({ catalogue }: { catalogue: StudyCatalogue }) {
  return (
    <section className="relative isolate rounded-3xl bg-[#102859] px-5 py-10 text-white sm:px-10 md:py-14 lg:px-14">
      <div className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
        {/* React preloads this from the head, with the same srcset and sizes. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={desk828.src}
          srcSet={desk.map(({ src, width }) => `${src} ${width}w`).join(", ")}
          sizes={deskSizes}
          alt=""
          fetchPriority="high"
          decoding="async"
          className="absolute inset-y-0 right-0 h-full w-full object-cover object-center opacity-50 sm:w-[72%] sm:opacity-100"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#102859] via-[#102859]/80 to-[#102859]/20 sm:from-30% sm:via-[#102859]/70 sm:via-50% sm:to-transparent sm:to-80%" />
      </div>
      <div className="max-w-[480px]">
        <h1 className="text-[clamp(1.9rem,5vw,3.5rem)] font-semibold leading-[1.1] tracking-[-0.045em]">
          What are you
          <br />
          studying <span className="text-cyan-300">today?</span>
        </h1>
        <p className="mb-6 mt-4 text-sm leading-relaxed text-sky-50 sm:text-base">
          Free A Level notes, past papers and flashcards.
        </p>
        <StudySearch catalogue={catalogue} />
      </div>
    </section>
  );
}
