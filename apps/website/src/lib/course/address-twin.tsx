import "server-only";

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { readOptions, type AddressOptions } from "./address-options";

type Given<P> = { params: Promise<P>; options?: AddressOptions };

/** A course page whose options come from its path, not its query, so it can be remembered. See address-options. */
export function twinOf<P extends object>(page: (props: Given<P>) => Promise<ReactNode>, metadata: (props: Given<P>) => Promise<Metadata>) {
  type Props = { params: Promise<P & { options: string }> };
  const read = async (params: Props["params"]) => {
    const options = readOptions((await params).options);
    if (!options) notFound();
    return { params, options };
  };
  return {
    metadata: async ({ params }: Props) => metadata(await read(params)),
    page: async ({ params }: Props) => page(await read(params)),
  };
}
