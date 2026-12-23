// A way back to the course from the wider library. The address travels in the
// link, so it is checked before it is ever shown as one.

const OPTION = "(view=quick|syllabus=\\d{4}-\\d{4})";
const PLACE = new RegExp(`^/learn(/[a-z0-9-]+){4,7}(\\?${OPTION}(&${OPTION})?)?(#[a-z0-9-]+)?$`);

/** A course, chapter or lesson address on this site. Anything else gives null. */
export function returnPath(value: string | null | undefined): string | null {
  return value && value.length <= 300 && PLACE.test(value) ? value : null;
}

/** Adds where the student came from to a library link. Leaves the link alone when that isn't a course address. */
export function withReturn(href: string, from: string | null | undefined): string {
  const place = returnPath(from);
  if (!place) return href;
  const [, path, hash = ""] = /^([^#]*)(#.*)?$/.exec(href)!;
  return `${path}${path.includes("?") ? "&" : "?"}from=${encodeURIComponent(place)}${hash}`;
}
