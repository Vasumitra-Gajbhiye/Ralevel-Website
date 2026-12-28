import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.hoisted(() => vi.fn());
vi.mock("@clerk/shared/loadClerkJsScript", () => ({ loadClerkUIScript: load }));

import { OnDemandClerkUI } from "../OnDemandClerkUI";

const controls = { updateProps: vi.fn(), mountComponent: vi.fn(), unmountComponent: vi.fn(), openModal: vi.fn(), closeModal: vi.fn() };
const mounted = vi.fn(async () => controls);
const made = vi.fn();

class Real {
  ensureMounted = mounted;
  constructor(...args: unknown[]) {
    made(...args);
  }
}

beforeEach(() => {
  vi.stubGlobal("window", {});
  load.mockImplementation(async () => {
    (window as unknown as Record<string, unknown>).__internal_ClerkUICtor = Real;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const clerk = { publishableKey: "pk_test_x", proxyUrl: "", domain: "" };
const args = [() => clerk, () => null, { signInUrl: "/sign-in" }, {}] as unknown as ConstructorParameters<typeof OnDemandClerkUI>;

describe("Clerk's sign-in interface", () => {
  it("isn't fetched by what Clerk does on every page", async () => {
    const ui = new OnDemandClerkUI(...args);
    const idle = await ui.ensureMounted();
    idle.updateProps({ appearance: { a: 1 } });
    idle.closeModal("signIn");
    idle.unmountComponent({ node: {} as HTMLDivElement });
    expect(load).not.toHaveBeenCalled();
  });

  it("is fetched once when a form is about to show, and gets what Clerk had sent before", async () => {
    const ui = new OnDemandClerkUI(...args);
    (await ui.ensureMounted()).updateProps({ appearance: { a: 1 } });
    const [first, second] = await Promise.all([ui.ensureMounted({ preloadHint: "SignIn" }), ui.ensureMounted({ preloadHint: "SignIn" })]);
    expect(first).toBe(controls);
    expect(second).toBe(controls);
    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith(clerk);
    expect(made).toHaveBeenCalledTimes(1);
    expect(made).toHaveBeenCalledWith(...args);
    expect(controls.updateProps.mock.calls).toEqual([[{ appearance: { a: 1 } }]]);
    // From here on Clerk works on the real one.
    expect(await ui.ensureMounted()).toBe(controls);
  });

  it("is fetched for a window Clerk opens without naming it", async () => {
    const ui = new OnDemandClerkUI(...args);
    (await ui.ensureMounted()).openModal("userVerification", { level: "x" });
    await vi.waitFor(() => expect(controls.openModal).toHaveBeenCalledWith("userVerification", { level: "x" }));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("can be asked for again after the fetch failed", async () => {
    const ui = new OnDemandClerkUI(...args);
    load.mockRejectedValueOnce(new Error("offline"));
    await expect(ui.ensureMounted({ preloadHint: "SignIn" })).rejects.toThrow("offline");
    await expect(ui.ensureMounted({ preloadHint: "SignIn" })).resolves.toBe(controls);
  });
});
