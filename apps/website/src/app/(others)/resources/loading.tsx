export default function Loading() {
  return (
    <div
      role="status"
      className="study-wrap space-y-6 py-12 motion-safe:animate-pulse"
    >
      <span className="sr-only">Loading resources</span>
      <div className="h-9 w-48 rounded-xl bg-sky-100" />
      <div className="h-12 rounded-xl bg-slate-100" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="h-20 rounded-2xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}
