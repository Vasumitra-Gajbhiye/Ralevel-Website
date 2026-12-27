// The graphs that A-level subjects sketch without numbers, with their true shapes.
// Unless a line says otherwise, each fits plot({ x: [0, 10], y: [0, 10] }). Use them as g.curve(curves.decay).
// `from` and `to` on a curve are where to start and stop it. `top` and the like are points worth marking.

const peak = (fn, a = 0, b = 10) => { let best = a; for (let x = a; x <= b; x += 0.005) if (fn(x) > fn(best)) best = x; return best; };
const extra = (fn, o) => Object.assign(fn, o);

// Reactions speed up as they warm, by the same factor each time, until the enzyme loses its shape.
const warm = (x) => Math.exp(0.3 * x) / (1 + Math.exp(2.6 * (x - 7))), warmTop = peak(warm);
const enzymeTemperature = extra((x) => (9 * warm(x)) / warm(warmTop), { top: [warmTop, 9] });

const enzymePh = extra((x) => 9 * Math.exp(-(((x - 5) / 1.7) ** 2)), { top: [5, 9] });
/** Rate against substrate concentration: bends over towards a limit. Half the limit is reached at x = 1.2. */
const saturation = extra((x) => (9.6 * x) / (1.2 + x), { limit: 9.6, half: 1.2 });
/** Photosynthesis against light: a straight rise, then something else is the limit. */
const limitingFactor = extra((x) => 8.5 * Math.tanh((x / 3.6) ** 1.6) ** (1 / 1.6), { limit: 8.5 });
/** Haemoglobin: S-shaped. x: 0 to 14 kPa, y: 0 to 100 %. A larger p50 is the curve moved right (more carbon dioxide). */
const oxygen = (p50 = 3.5) => (x) => (100 * x ** 2.8) / (p50 ** 2.8 + x ** 2.8);
const population = extra((x) => 9 / (1 + Math.exp(-1.1 * (x - 4.5))), { limit: 9 });
/** x: 0 to 5 ms, y: −90 to 50 mV. Rest is −70, the peak is about +40, then a dip below rest. */
const actionPotential = (t) => -70 + 15 / (1 + Math.exp(-14 * (t - 0.8))) * (t < 1.35 ? 1 : Math.exp(-6 * (t - 1.35))) + 98 * Math.exp(-(((t - 1.35) / (t < 1.35 ? 0.2 : 0.36)) ** 2)) - 13 * Math.exp(-(((t - 2.6) / 0.55) ** 2));

/** Halves every 2.2 along: radioactive decay, a capacitor discharging, light through an absorber, a thermistor warming. */
const decay = extra((x) => 9 * 0.5 ** (x / 2.2), { half: 2.2 });
const charging = extra((x) => 9 * (1 - Math.exp(-x / 2)), { limit: 9 });
const growth = (x) => 0.6 * Math.exp(0.27 * x);
const inverse = extra((x) => 9 / x, { from: 0.95 });
const inverseSquare = extra((x) => 9 / x ** 2, { from: 0.98 });
/** Current against p.d., both ways. Plot x and y from −10 to 10. */
const lamp = (x) => 3.4 * Math.asinh(x * 0.75);
const diode = extra((x) => 0.012 * (Math.exp(1.1 * x) - 1), { to: 6.1 });
/** Amplitude against driving frequency. The natural frequency is 5. Damping 0.18 is light, 0.6 is heavy. */
const resonance = (damping = 0.18) => (x) => 1.6 / Math.sqrt((1 - (x / 5) ** 2) ** 2 + (damping * (x / 5)) ** 2);
const damped = (x) => 8 * Math.exp(-x / 4) * Math.cos(Math.PI * x);

/** Molecules against energy. The hotter curve is lower and further right, with the same area. Cool 2.2, hot 3. */
const boltzmann = (kT = 2.2) => (x) => 45 * Math.sqrt(x) * Math.exp(-x / kT) * kT ** -1.5;
/**
 * pH against volume of alkali added, worked out properly. x: 0 to 50 cm³, y: 0 to 14.
 * 25 cm³ of 0.10 mol dm⁻³ acid; the alkali is 0.10 mol dm⁻³ too. "weak" means ethanoic acid or ammonia.
 */
const titration = ({ acid = "strong", alkali = "strong" } = {}) => (v) => {
  const Kw = 1e-14, Ka = acid === "weak" ? 10 ** -4.76 : 1e6, Kb = alkali === "weak" ? 10 ** -4.75 : 1e6, A = 2.5 / (25 + v), B = (0.1 * v) / (25 + v);
  let lo = 0, hi = 14;
  for (let i = 0; i < 60; i++) { const pH = (lo + hi) / 2, h = 10 ** -pH; if ((B * h) / (h + Kw / Kb) + h - Kw / h - (A * Ka) / (Ka + h) > 0) lo = pH; else hi = pH; }
  return (lo + hi) / 2;
};

// One cost function, so marginal cost always cuts the other two at their lowest points.
const [F, a, b, c] = [9, 4.4, 0.75, 0.06];
const averageCost = extra((q) => F / q + a - b * q + c * q * q, { from: 1.45 }), least = peak((q) => -averageCost(q), 1.45);
averageCost.lowest = [least, averageCost(least)];
const averageVariableCost = extra((q) => a - b * q + c * q * q, { from: 0.4, lowest: [b / (2 * c), a - (b * b) / (4 * c)] });
const marginalCost = extra((q) => a - 2 * b * q + 3 * c * q * q, { from: 0.4 });

export const curves = {
  enzymeTemperature, enzymePh, saturation, limitingFactor, oxygen, population, actionPotential,
  decay, charging, growth, inverse, inverseSquare, lamp, diode, resonance, damped,
  boltzmann, titration, averageCost, averageVariableCost, marginalCost,
};
