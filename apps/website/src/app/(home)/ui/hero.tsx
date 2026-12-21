import Image from "next/image";
import StudySearch from "@/components/study/StudySearch";
import type { StudyCatalogue } from "@/lib/study-catalogue";

export default function Hero({ catalogue }: { catalogue: StudyCatalogue }) {
  return (
    <section className="relative isolate rounded-3xl bg-[#102859] px-5 py-10 text-white sm:px-10 md:py-14 lg:px-14">
      <div className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
        <Image
          src="/study-desk.webp"
          alt=""
          fill
          unoptimized
          priority
          className="!left-auto !w-full object-cover object-center opacity-50 sm:!w-[72%] sm:opacity-100"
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
