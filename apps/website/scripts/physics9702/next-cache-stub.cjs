// Page caching only exists inside a running site. A script reads straight
// through, and has no pages of its own to refresh.
exports.unstable_cache = (fn) => fn;
exports.revalidateTag = () => {};
