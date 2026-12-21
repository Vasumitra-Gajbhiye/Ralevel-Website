import Link from "next/link";

/** Shown for a `?syllabus=` this site doesn't have. It never opens another edition. */
export default function UnknownEdition({ title, defaultHref }: { title: string; defaultHref: string }) {
  return (
    <div className="study-wrap max-w-3xl py-12">
      <h1 className="study-title">We don’t have those exam years</h1>
      <p className="mb-6 mt-3 text-slate-600">
        This link asks for a version of {title} that isn’t on the site. Check the years with your teacher before using
        different notes.
      </p>
      <Link
        href={defaultHref}
        className="inline-flex min-h-12 items-center justify-center rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800"
      >
        See the version we have
      </Link>
    </div>
  );
}
