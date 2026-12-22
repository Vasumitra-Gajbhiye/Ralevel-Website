// Changes the address of the page that is open, without telling the router.
//
// The router wraps `window.history.replaceState`, and treats every call as a navigation of its own.
// A navigation of its own throws away one that is still loading. So a lesson that wrote its section
// into the address while the reader scrolled could cancel the link the reader had just tapped: on a
// slow connection the tap did nothing (found in Phase 7.5.6b).
//
// Only the part after `#` changes here, which the router doesn't render from. The entry keeps the
// state the router stored in it, so Back and Forward restore the page as before.

/** Replaces the address of the current history entry. Never starts, or cancels, a navigation. */
export function replaceAddressQuietly(url: string): void {
  History.prototype.replaceState.call(window.history, window.history.state, "", url);
}
