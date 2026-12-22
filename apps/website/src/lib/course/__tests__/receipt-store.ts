// A stand-in for a browser's storage, with each way it can fail. For tests only.

export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const receipt = (n: number, extra: { question?: string } = {}) => ({ id: uuid(n), section: "motion-graphs", at: n, ...extra });

export type Faults = { failSet?: boolean; failGet?: boolean; failRemove?: boolean; forget?: boolean };

export function memory(faults: Faults = {}) {
  const map = new Map<string, string>();
  return {
    map,
    faults,
    get length() {
      if (faults.failGet) throw new Error("denied");
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => {
      if (faults.failGet) throw new Error("denied");
      return map.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (faults.failSet) throw new Error("full");
      if (!faults.forget) map.set(k, v);
    },
    removeItem: (k: string) => {
      if (faults.failRemove) throw new Error("denied");
      map.delete(k);
    },
  };
}
