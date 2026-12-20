// How card text becomes HTML. Shared by CardText and the server's check on
// AI-written cards, so a card that passes the check is one that displays.

import "katex/contrib/mhchem";
import type { Options } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

export const REMARK_PLUGINS: NonNullable<Options["remarkPlugins"]> = [remarkGfm, remarkMath];
export const REHYPE_PLUGINS: NonNullable<Options["rehypePlugins"]> = [rehypeKatex];
