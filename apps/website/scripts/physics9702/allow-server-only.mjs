// Next gives its server files an empty "server-only" module. A script run with
// tsx has no such module, so this points it at an empty file. Loaded only by
// the rehearsal commands, never by the site.
import { registerHooks } from "node:module";

const empty = new URL("./empty-module.cjs", import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: empty, format: "commonjs", shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
