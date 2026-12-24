// A figure file calls figure({...brief, draw}) and gets back something fig.mjs can build and check.
import { curves } from "./curves.mjs";
import { makeDraw } from "./draw.mjs";
import { makeParts } from "./parts.mjs";
import { TEXT, USES } from "./tokens.mjs";

export function figure(spec) {
  const use = USES[spec.use];
  if (!use) throw new Error(`use must be one of: ${Object.keys(USES).join(", ")} (got "${spec.use}").`);
  const style = use.style ?? spec.style;
  const size = spec.size ?? [use.width, use.height[1]];
  return {
    ...spec, size, style,
    /** The drawing before colours and letters are fixed. check.mjs reads this. */
    source() {
      const draw = makeDraw(style, spec.id, TEXT[spec.use] ?? TEXT[style]);
      const kit = { ...draw, ...makeParts(draw), curves, W: size[0], H: size[1] };
      return draw.flat(spec.draw(kit));
    },
  };
}
