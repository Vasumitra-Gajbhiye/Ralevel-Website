"use client";

import { loadClerkUIScript } from "@clerk/shared/loadClerkJsScript";
import type { ClerkUIConstructor, ClerkUIInstance, ComponentControls } from "@clerk/shared/ui";

type Args = ConstructorParameters<ClerkUIConstructor>;
type Change = Parameters<ComponentControls["updateProps"]>[0];

/**
 * Stands in for Clerk's sign-in interface until something is about to show it.
 *
 * Clerk normally fetches the interface (about 250 KB) on every page, and the site shows it only on
 * /sign-in and /sign-up. `prefetchUI={false}` isn't enough by itself: Clerk then has no interface at all,
 * and those pages stay empty. So Clerk is given this, and the first form to open fetches the real one,
 * from the same address as before.
 */
export class OnDemandClerkUI implements ClerkUIInstance {
  static version = "";
  version = "";
  private args: Args;
  private real?: Promise<ClerkUIInstance>;
  private changes: Change[] = [];

  constructor(...args: Args) {
    this.args = args;
  }

  private fetch(): Promise<ClerkUIInstance> {
    this.real ??= this.start().catch((error) => {
      // The next form to open tries again.
      this.real = undefined;
      throw error;
    });
    return this.real;
  }

  private async start() {
    const clerk = this.args[0]();
    await loadClerkUIScript({ publishableKey: clerk.publishableKey, proxyUrl: clerk.proxyUrl, domain: clerk.domain });
    const Real = (window as { __internal_ClerkUICtor?: ClerkUIConstructor }).__internal_ClerkUICtor;
    if (!Real) throw new Error("Clerk's sign-in interface didn't load.");
    const ui = new Real(...this.args);
    if (this.changes.length) {
      const controls = await ui.ensureMounted();
      for (const change of this.changes.splice(0)) controls.updateProps(change);
    }
    return ui;
  }

  /** Clerk calls this before everything it does with the interface, and names a form when it is about to show one. */
  ensureMounted = async (options?: { preloadHint?: string }): Promise<ComponentControls> => {
    if (this.real || options?.preloadHint) return (await this.fetch()).ensureMounted(options);
    const then = async (act: (controls: ComponentControls) => void) => act(await (await this.fetch()).ensureMounted());
    return {
      // Clerk sends the appearance once at the start of every page. That can wait for a form.
      updateProps: (change) => void this.changes.push(change),
      // Nothing is open yet, so there is nothing to close.
      unmountComponent: () => {},
      closeModal: () => {},
      closeDrawer: () => {},
      prefetch: () => {},
      mountComponent: (params) => void then((controls) => controls.mountComponent(params)),
      openModal: (modal, props) => void then((controls) => controls.openModal(modal, props)),
      openDrawer: (drawer, props) => void then((controls) => controls.openDrawer(drawer, props)),
      mountImpersonationFab: () => void then((controls) => controls.mountImpersonationFab()),
    };
  };
}
