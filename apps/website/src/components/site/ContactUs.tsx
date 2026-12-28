import Link from "next/link";

const groups = {
  Study: [
    ["Notes", "/notes"],
    ["Resources", "/resources"],
    ["Past papers", "/past-papers"],
    ["Flashcards", "/flashcards"],
    ["Dashboard", "/dashboard"],
  ],
  Community: [
    ["Discord", "https://discord.gg/vS7eTFKZfD"],
    ["Reddit", "https://www.reddit.com/r/alevel/"],
    ["Minecraft", "/minecraft-funding"],
    ["Our team", "/team"],
  ],
  Explore: [
    ["Scholarships", "/scholarships"],
    ["Blogs", "/blogs"],
    ["Certificates", "/certificates"],
    ["Apply", "/apply"],
  ],
  Legal: [
    ["Privacy policy", "/legal/privacy-policy"],
    ["Terms of service", "/legal/terms-of-service"],
    ["Discord rules", "/legal/discord-regulations"],
  ],
};

export default function ContactUs() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 py-12 text-sm tracking-normal text-slate-600">
      <div className="study-wrap grid grid-cols-2 gap-7 md:grid-cols-4 lg:grid-cols-[1.6fr_repeat(4,1fr)]">
        <div className="col-span-2 md:col-span-4 lg:col-span-1">
          {/* Footer links wait for a click. Fetching ahead brought in the scripts of About and Blogs, about 200 KB,
              for anyone who reached the footer, and sometimes while the page above it was still filling in. */}
          <Link
            href="/about"
            prefetch={false}
            className="text-xl font-bold tracking-tight text-slate-900"
          >
            r/alevel
          </Link>
          <p className="mt-2 text-xs">Designed and built by Vasumitra</p>
          <a
            className="mt-4 inline-block hover:text-sky-700"
            href="mailto:r.alevelserver@gmail.com"
          >
            r.alevelserver@gmail.com
          </a>
        </div>
        {Object.entries(groups).map(([name, items]) => (
          <div key={name}>
            <h2 className="mb-2 font-semibold text-slate-900">{name}</h2>
            {items.map(([label, href]) => (
              <Link
                key={href}
                className="block py-2 hover:text-sky-700 hover:underline"
                href={href}
                prefetch={false}
              >
                {label}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </footer>
  );
}
