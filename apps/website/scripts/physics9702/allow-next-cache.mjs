// Points "next/cache" at a stand-in, for a script run with tsx. Loaded only by
// the release command, never by the site.
import { registerHooks } from "node:module";

const stub = new URL("./next-cache-stub.cjs", import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/cache") return { url: stub, format: "commonjs", shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
