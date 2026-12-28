/**
 * Lists keep their public address, /blogs?page=2. next.config.mjs answers it from /blogs/page/2,
 * because a page that reads `?page=` itself can't be built ahead of time.
 */
export const pagedHref = (base: string, page: number) => (page > 1 ? `${base}?page=${page}` : base);
