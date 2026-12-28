import { notFound, redirect } from "next/navigation";

/** The page number in the built address. Page 1 is the list itself. */
export function pageNumber(value: string, base: string): number {
  if (!/^[1-9]\d{0,2}$/.test(value)) notFound();
  if (value === "1") redirect(base);
  return Number(value);
}

/** A page past the end, such as an old link to a list that has since got shorter, goes to the start. */
export function checkPage(page: number, totalPages: number, base: string) {
  if (page > 1 && page > totalPages) redirect(base);
}
