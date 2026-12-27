// Safe arithmetic & scientific expression parser/evaluator.
// Pure, zero eval/Function/dynamic code. Shared by widgets, MCP calculate, and
// the student practice calculator.

import { getConstant, PHYSICS_CONSTANTS } from "./constants";

export { getConstant, PHYSICS_CONSTANTS, CONSTANT_NAMES, type ConstantDef } from "./constants";
export { formatSigFigs, formatValue, formatWithUnit, roundSigFigs, spokenUnit } from "./format";

export type AngleMode = "deg" | "rad";

export type ParseOptions = {
  /** Angle unit for un-suffixed sin/cos/tan and their inverses. Defaults to "deg". */
  angleMode?: AngleMode;
  /** Whether named variables (identifiers other than constants/functions) are allowed. */
  allowVariables?: boolean;
  /** Whether Cambridge data-sheet constants and pi are recognised automatically. */
  allowConstants?: boolean;
  /** Auto-close unmatched "(" at the end of input (used by the student calculator). */
  autoCloseParens?: boolean;
  /** Maximum expression length in characters. */
  maxLength?: number;
};

export type EvalOptions = ParseOptions & {
  /** Values for named variables. Overrides built-in constants when names match. */
  vars?: Readonly<Record<string, number>>;
};

export type CalcResult = { ok: true; value: number } | { ok: false; error?: string };

export type CompiledExpression = {
  /** Original expression text. */
  source: string;
  /** Unique variable identifiers referenced (excluding resolved built-in constants). */
  variables: readonly string[];
  /** Built-in constants referenced (excluding any overridden by declared variables). */
  constants: readonly string[];
  /** Evaluate with the supplied variable map. Never throws on arithmetic/domain errors. */
  eval: (vars?: Readonly<Record<string, number>>) => CalcResult;
};

export type ParseOutcome = { ok: true; expr: CompiledExpression } | { ok: false; error: string };

const DEFAULT_MAX_LENGTH = 300;
const MAX_DEPTH = 24;
const MAX_NODES = 250;

const BLOCKED_NAMES = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "toString",
  "valueOf",
  "hasOwnProperty",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
  "eval",
  "Function",
  "window",
  "global",
  "globalThis",
  "process",
]);

type FnName =
  | "sin" | "cos" | "tan" | "asin" | "acos" | "atan"
  | "sind" | "cosd" | "tand" | "asind" | "acosd" | "atand"
  | "sinr" | "cosr" | "tanr" | "asinr" | "acosr" | "atanr"
  | "sqrt" | "ln" | "log" | "exp" | "abs";

const FN_NAMES = new Set<string>([
  "sin", "cos", "tan", "asin", "acos", "atan",
  "sind", "cosd", "tand", "asind", "acosd", "atand",
  "sinr", "cosr", "tanr", "asinr", "acosr", "atanr",
  "sqrt", "ln", "log", "exp", "abs",
]);

type Token =
  | { t: "num"; v: number }
  | { t: "ident"; v: string }
  | { t: "op"; v: "+" | "-" | "*" | "/" | "^" }
  | { t: "(" | ")" | "sqrt" | "sq" | "cb" }
  | { t: "fn"; v: FnName };

type Node =
  | { k: "num"; v: number }
  | { k: "ident"; v: string }
  | { k: "neg"; a: Node }
  | { k: "bin"; op: "+" | "-" | "*" | "/" | "^"; l: Node; r: Node }
  | { k: "sq"; a: Node }
  | { k: "cb"; a: Node }
  | { k: "fn"; fn: FnName; a: Node };

class ParseError extends Error {}
const fail = (message: string): never => {
  throw new ParseError(message);
};

const NUMBER_RE = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+\-−]?\d+)?/;
const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*/;
const INV_TRIG_RE = /^(sin|cos|tan)⁻¹/i;

function tokenize(input: string, opts: Required<Pick<ParseOptions, "autoCloseParens" | "maxLength">>): Token[] {
  if (input.length > opts.maxLength) fail(`Expression is longer than ${opts.maxLength} characters.`);
  if (input.trim() === "") fail("Expression is empty.");

  const tokens: Token[] = [];
  let depth = 0;
  let i = 0;

  while (i < input.length) {
    const rest = input.slice(i);
    const ch = rest[0];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    const num = NUMBER_RE.exec(rest);
    if (num) {
      const value = Number(num[0].replace("−", "-"));
      if (!Number.isFinite(value)) fail(`Number “${num[0]}” is out of range.`);
      tokens.push({ t: "num", v: value });
      i += num[0].length;
      continue;
    }

    const invTrig = INV_TRIG_RE.exec(rest);
    if (invTrig) {
      tokens.push({ t: "fn", v: `a${invTrig[1].toLowerCase()}` as FnName });
      i += invTrig[0].length;
      continue;
    }

    if (ch === "π") {
      tokens.push({ t: "ident", v: "pi" });
      i += 1;
      continue;
    }

    const ident = IDENT_RE.exec(rest);
    if (ident) {
      const name = ident[0];
      const lower = name.toLowerCase();
      if (BLOCKED_NAMES.has(name) || BLOCKED_NAMES.has(lower)) {
        fail(`Name “${name}” is not allowed.`);
      }
      if (FN_NAMES.has(lower)) {
        tokens.push({ t: "fn", v: lower as FnName });
      } else {
        tokens.push({ t: "ident", v: name });
      }
      i += name.length;
      continue;
    }

    i += 1;
    if (ch === "+") tokens.push({ t: "op", v: "+" });
    else if (ch === "-" || ch === "−") tokens.push({ t: "op", v: "-" });
    else if (ch === "*" || ch === "×") tokens.push({ t: "op", v: "*" });
    else if (ch === "/" || ch === "÷") tokens.push({ t: "op", v: "/" });
    else if (ch === "^") tokens.push({ t: "op", v: "^" });
    else if (ch === "²") tokens.push({ t: "sq" });
    else if (ch === "³") tokens.push({ t: "cb" });
    else if (ch === "√") tokens.push({ t: "sqrt" });
    else if (ch === "(") {
      depth += 1;
      if (depth > MAX_DEPTH) fail("Too many nested brackets.");
      tokens.push({ t: "(" });
    } else if (ch === ")") {
      depth -= 1;
      if (depth < 0) fail("Unexpected closing bracket.");
      tokens.push({ t: ")" });
    } else {
      fail(`Unexpected character “${ch}”.`);
    }
  }

  if (depth > 0) {
    if (!opts.autoCloseParens) fail("Unclosed bracket.");
    for (; depth > 0; depth -= 1) tokens.push({ t: ")" });
  }

  return tokens;
}

function buildAst(
  tokens: Token[],
  opts: { allowVariables: boolean; allowConstants: boolean },
): { root: Node; identifiers: Set<string> } {
  let pos = 0;
  let nodes = 0;
  let depth = 0;
  const identifiers = new Set<string>();

  const peek = () => tokens[pos];
  const make = (node: Node): Node => {
    nodes += 1;
    if (nodes > MAX_NODES) fail("Expression is too complex.");
    return node;
  };
  const enter = <T>(fn: () => T): T => {
    depth += 1;
    if (depth > MAX_DEPTH) fail("Expression is too deeply nested.");
    try {
      return fn();
    } finally {
      depth -= 1;
    }
  };

  // expr = term (("+" | "-") term)*
  function expr(): Node {
    return enter(() => {
      let left = term();
      for (let t = peek(); t?.t === "op" && (t.v === "+" || t.v === "-"); t = peek()) {
        pos += 1;
        const right = term();
        left = make({ k: "bin", op: t.v, l: left, r: right });
      }
      return left;
    });
  }

  // term = unary (("*" | "/" | implicit) unary/power)*
  function term(): Node {
    let left = unary();
    for (;;) {
      const t = peek();
      if (t?.t === "op" && (t.v === "*" || t.v === "/")) {
        pos += 1;
        const right = unary();
        left = make({ k: "bin", op: t.v, l: left, r: right });
      } else if (t && (t.t === "(" || t.t === "sqrt" || t.t === "fn" || t.t === "ident")) {
        // Implicit multiplication: 2(3+1), 2sin(30), 2√9, 2x, (a)(b).
        // A bare number after another value (e.g. "2 3") is still rejected.
        const right = power();
        left = make({ k: "bin", op: "*", l: left, r: right });
      } else {
        return left;
      }
    }
  }

  // unary = ("-" | "+") unary | power   (so -3^2 = -9)
  function unary(): Node {
    return enter(() => {
      const t = peek();
      if (t?.t === "op" && (t.v === "-" || t.v === "+")) {
        pos += 1;
        const inner = unary();
        return t.v === "-" ? make({ k: "neg", a: inner }) : inner;
      }
      return power();
    });
  }

  // power = postfix ("^" unary)?   (right associative)
  function power(): Node {
    const base = postfix();
    const t = peek();
    if (t?.t === "op" && t.v === "^") {
      pos += 1;
      const exp = unary();
      return make({ k: "bin", op: "^", l: base, r: exp });
    }
    return base;
  }

  // postfix = atom ("²" | "³")*
  function postfix(): Node {
    let node = atom();
    for (;;) {
      const t = peek();
      if (t?.t === "sq") {
        pos += 1;
        node = make({ k: "sq", a: node });
      } else if (t?.t === "cb") {
        pos += 1;
        node = make({ k: "cb", a: node });
      } else {
        return node;
      }
    }
  }

  // Operand of √ and functions: signed atom (so `cos 60`, `√-1`, `sin(x)` work).
  function operand(): Node {
    return enter(() => {
      const t = peek();
      if (t?.t === "op" && (t.v === "-" || t.v === "+")) {
        pos += 1;
        const inner = operand();
        return t.v === "-" ? make({ k: "neg", a: inner }) : inner;
      }
      return atom();
    });
  }

  function atom(): Node {
    const t = tokens[pos];
    if (!t) fail("Unexpected end of expression.");
    pos += 1;

    switch (t.t) {
      case "num":
        return make({ k: "num", v: t.v });
      case "ident": {
        const isConst = Boolean(getConstant(t.v));
        if (isConst && !opts.allowConstants && !opts.allowVariables) {
          fail(`Constant “${t.v}” is not allowed.`);
        }
        if (!isConst && !opts.allowVariables) {
          fail(`Unknown name “${t.v}”.`);
        }
        identifiers.add(t.v);
        return make({ k: "ident", v: t.v });
      }
      case "(": {
        const inner = expr();
        if (peek()?.t !== ")") fail("Expected closing bracket.");
        pos += 1;
        return inner;
      }
      case "sqrt":
        return make({ k: "fn", fn: "sqrt", a: operand() });
      case "fn":
        return make({ k: "fn", fn: t.v, a: operand() });
      default:
        return fail("Expected a number, name, or bracket.");
    }
  }

  const root = expr();
  if (pos !== tokens.length) fail("Unexpected token in expression.");
  return { root, identifiers };
}

const RAD = Math.PI / 180;

function isOddMultipleOfHalfPi(x: number): boolean {
  const k = x / (Math.PI / 2);
  const nearest = Math.round(k);
  return Math.abs(nearest % 2) === 1 && Math.abs(k - nearest) < 1e-12;
}

function isMultipleOfPi(x: number): boolean {
  const k = x / Math.PI;
  return Math.abs(k - Math.round(k)) < 1e-12;
}

function applyFn(fn: FnName, x: number, angleMode: AngleMode): number {
  const useDeg = fn.endsWith("d") ? true : fn.endsWith("r") ? false : angleMode === "deg";

  switch (fn) {
    case "sqrt":
      return x < 0 ? Number.NaN : Math.sqrt(x);
    case "abs":
      return Math.abs(x);
    case "ln":
      return x <= 0 ? Number.NaN : Math.log(x);
    case "log":
      return x <= 0 ? Number.NaN : Math.log10(x);
    case "exp":
      return Math.exp(x);
    case "sin":
    case "sind":
    case "sinr":
      if (useDeg) return x % 180 === 0 ? 0 : Math.sin(x * RAD);
      return isMultipleOfPi(x) ? 0 : Math.sin(x);
    case "cos":
    case "cosd":
    case "cosr":
      if (useDeg) return (x - 90) % 180 === 0 ? 0 : Math.cos(x * RAD);
      return isOddMultipleOfHalfPi(x) ? 0 : Math.cos(x);
    case "tan":
    case "tand":
    case "tanr":
      if (useDeg) {
        if ((x - 90) % 180 === 0) return Number.NaN;
        return x % 180 === 0 ? 0 : Math.tan(x * RAD);
      }
      if (isOddMultipleOfHalfPi(x)) return Number.NaN;
      return isMultipleOfPi(x) ? 0 : Math.tan(x);
    case "asin":
    case "asind":
    case "asinr":
      if (Math.abs(x) > 1) return Number.NaN;
      return useDeg ? Math.asin(x) / RAD : Math.asin(x);
    case "acos":
    case "acosd":
    case "acosr":
      if (Math.abs(x) > 1) return Number.NaN;
      return useDeg ? Math.acos(x) / RAD : Math.acos(x);
    case "atan":
    case "atand":
    case "atanr":
      return useDeg ? Math.atan(x) / RAD : Math.atan(x);
  }
}

function evalNode(
  node: Node,
  vars: Readonly<Record<string, number>> | undefined,
  opts: { allowConstants: boolean; angleMode: AngleMode },
): number {
  switch (node.k) {
    case "num":
      return node.v;
    case "ident": {
      if (vars && Object.hasOwn(vars, node.v)) {
        const value = vars[node.v];
        return typeof value === "number" && Number.isFinite(value) ? value : Number.NaN;
      }
      if (opts.allowConstants) {
        const c = getConstant(node.v);
        if (c) return c.value;
      }
      return Number.NaN;
    }
    case "neg":
      return -evalNode(node.a, vars, opts);
    case "sq": {
      const v = evalNode(node.a, vars, opts);
      return v * v;
    }
    case "cb": {
      const v = evalNode(node.a, vars, opts);
      return v * v * v;
    }
    case "fn": {
      const v = evalNode(node.a, vars, opts);
      return Number.isFinite(v) ? applyFn(node.fn, v, opts.angleMode) : Number.NaN;
    }
    case "bin": {
      const l = evalNode(node.l, vars, opts);
      const r = evalNode(node.r, vars, opts);
      if (!Number.isFinite(l) || !Number.isFinite(r)) return Number.NaN;
      switch (node.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          return r === 0 ? Number.NaN : l / r;
        case "^":
          return l ** r;
      }
    }
  }
}

/**
 * Parse and compile an expression once so it can be checked statically and
 * evaluated repeatedly (e.g. when plotting curves or sampling slider ranges).
 */
export function parseExpression(input: string, options: ParseOptions = {}): ParseOutcome {
  const angleMode = options.angleMode ?? "deg";
  const allowVariables = options.allowVariables ?? true;
  const allowConstants = options.allowConstants ?? true;
  const autoCloseParens = options.autoCloseParens ?? false;
  const maxLength = options.maxLength ?? DEFAULT_MAX_LENGTH;

  try {
    const tokens = tokenize(input, { autoCloseParens, maxLength });
    const { root, identifiers } = buildAst(tokens, { allowVariables, allowConstants });

    const variables: string[] = [];
    const constants: string[] = [];
    for (const name of identifiers) {
      if (allowConstants && Object.hasOwn(PHYSICS_CONSTANTS, name)) constants.push(name);
      else variables.push(name);
    }

    const evaluateCompiled = (vars?: Readonly<Record<string, number>>): CalcResult => {
      const raw = evalNode(root, vars, { allowConstants, angleMode });
      if (!Number.isFinite(raw)) {
        return { ok: false, error: "Result is not a finite number." };
      }
      // Drop float noise such as 0.1 + 0.2.
      const value = Number(raw.toPrecision(12));
      return { ok: true, value: value === 0 ? 0 : value };
    };

    return {
      ok: true,
      expr: {
        source: input,
        variables,
        constants,
        eval: evaluateCompiled,
      },
    };
  } catch (error) {
    if (error instanceof ParseError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}

/** Parse and evaluate an expression once with optional variables and angle mode. */
export function evaluateExpression(input: string, options: EvalOptions = {}): CalcResult {
  const parsed = parseExpression(input, options);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  return parsed.expr.eval(options.vars);
}

/**
 * Return every identifier in an expression, including names that collide with
 * built-in constants. Useful when a widget checks whether all declared
 * variables exist and whether any constants are overridden.
 */
export function expressionIdentifiers(input: string, options: ParseOptions = {}): string[] | null {
  const parsed = parseExpression(input, options);
  if (!parsed.ok) return null;
  return [...parsed.expr.variables, ...parsed.expr.constants];
}
