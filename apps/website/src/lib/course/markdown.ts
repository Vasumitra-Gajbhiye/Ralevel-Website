/**
 * Puts $$maths$$ on its own lines so it is displayed, and keeps a number with
 * its unit when a line wraps.
 */
export const displayMaths = (md: string) =>
  md
    .replace(/^\$\$([\s\S]+?)\$\$$/gm, (_, tex: string) => ["$$", tex, "$$"].join("\n"))
    .replace(/(\d) (m|km|s)\b/g, "$1\u00a0$2");
