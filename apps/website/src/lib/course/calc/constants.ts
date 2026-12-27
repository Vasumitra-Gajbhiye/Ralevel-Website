// Cambridge International AS & A Level Physics (9702) data-sheet constants.
// Pure and client-safe. Values match the 2025–2027 data booklet.

export type ConstantDef = {
  /** Symbol as displayed in working lines. */
  symbol: string;
  /** Plain-English name. */
  name: string;
  /** Numerical value in SI units. */
  value: number;
  /** SI unit string, or empty for dimensionless constants. */
  unit: string;
};

export const PHYSICS_CONSTANTS: Readonly<Record<string, ConstantDef>> = {
  g: { symbol: "g", name: "Acceleration of free fall", value: 9.81, unit: "m s⁻²" },
  c: { symbol: "c", name: "Speed of light in free space", value: 3.0e8, unit: "m s⁻¹" },
  h: { symbol: "h", name: "Planck constant", value: 6.63e-34, unit: "J s" },
  e: { symbol: "e", name: "Elementary charge", value: 1.60e-19, unit: "C" },
  u: { symbol: "u", name: "Unified atomic mass unit", value: 1.66e-27, unit: "kg" },
  m_p: { symbol: "mₚ", name: "Rest mass of proton", value: 1.67e-27, unit: "kg" },
  m_n: { symbol: "mₙ", name: "Rest mass of neutron", value: 1.67e-27, unit: "kg" },
  m_e: { symbol: "mₑ", name: "Rest mass of electron", value: 9.11e-31, unit: "kg" },
  N_A: { symbol: "Nₐ", name: "Avogadro constant", value: 6.02e23, unit: "mol⁻¹" },
  R: { symbol: "R", name: "Molar gas constant", value: 8.31, unit: "J K⁻¹ mol⁻¹" },
  k: { symbol: "k", name: "Boltzmann constant", value: 1.38e-23, unit: "J K⁻¹" },
  epsilon_0: { symbol: "ε₀", name: "Permittivity of free space", value: 8.85e-12, unit: "F m⁻¹" },
  sigma: { symbol: "σ", name: "Stefan–Boltzmann constant", value: 5.67e-8, unit: "W m⁻² K⁻⁴" },
  G: { symbol: "G", name: "Gravitational constant", value: 6.67e-11, unit: "N m² kg⁻²" },
  pi: { symbol: "π", name: "Pi", value: Math.PI, unit: "" },
};

export const CONSTANT_NAMES = Object.keys(PHYSICS_CONSTANTS) as readonly string[];

export function getConstant(name: string): ConstantDef | undefined {
  return Object.hasOwn(PHYSICS_CONSTANTS, name) ? PHYSICS_CONSTANTS[name] : undefined;
}
