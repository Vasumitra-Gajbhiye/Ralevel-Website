// A small scientific calculator: tokenizer + precedence parser. No eval.

export type CalcResult = { ok: true; value: number } | { ok: false };

const MAX_LENGTH = 80;

type Fn = "sin" | "cos" | "tan" | "asin" | "acos" | "atan";

type Token =
  | { t: "num"; v: number }
  | { t: "op"; v: "+" | "-" | "*" | "/" | "^" }
  | { t: "(" | ")" | "sqrt" | "sq" }
  | { t: "fn"; v: Fn };

class Invalid extends Error {}

const fail = (): never => {
  throw new Invalid();
};

const NUMBER = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+\-−]?\d+)?/;
const FUNCTION = /^(sin|cos|tan)(⁻¹)?/i;

function tokenize(input: string): Token[] {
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
    const num = NUMBER.exec(rest);
    if (num) {
      const value = Number(num[0].replace("−", "-"));
      if (!Number.isFinite(value)) fail();
      tokens.push({ t: "num", v: value });
      i += num[0].length;
      continue;
    }
    const fn = FUNCTION.exec(rest);
    if (fn) {
      const name = fn[1].toLowerCase();
      tokens.push({ t: "fn", v: (fn[2] ? `a${name}` : name) as Fn });
      i += fn[0].length;
      continue;
    }
    i += 1;
    if (ch === "+") tokens.push({ t: "op", v: "+" });
    else if (ch === "-" || ch === "−") tokens.push({ t: "op", v: "-" });
    else if (ch === "*" || ch === "×") tokens.push({ t: "op", v: "*" });
    else if (ch === "/" || ch === "÷") tokens.push({ t: "op", v: "/" });
    else if (ch === "^") tokens.push({ t: "op", v: "^" });
    else if (ch === "²") tokens.push({ t: "sq" });
    else if (ch === "√") tokens.push({ t: "sqrt" });
    else if (ch === "(") {
      depth += 1;
      tokens.push({ t: "(" });
    } else if (ch === ")") {
      depth -= 1;
      if (depth < 0) fail();
      tokens.push({ t: ")" });
    } else fail();
  }
  // Auto-close missing brackets.
  for (; depth > 0; depth -= 1) tokens.push({ t: ")" });
  return tokens;
}

const finite = (n: number) => (Number.isFinite(n) ? n : fail());

const RAD = Math.PI / 180;

function applyFn(fn: Fn, x: number): number {
  switch (fn) {
    // Exact multiples are special-cased so cos 90 is 0, not 6e-17.
    case "sin":
      return x % 180 === 0 ? 0 : Math.sin(x * RAD);
    case "cos":
      return (x - 90) % 180 === 0 ? 0 : Math.cos(x * RAD);
    case "tan":
      if ((x - 90) % 180 === 0) return fail();
      return x % 180 === 0 ? 0 : Math.tan(x * RAD);
    case "asin":
      return Math.abs(x) > 1 ? fail() : Math.asin(x) / RAD;
    case "acos":
      return Math.abs(x) > 1 ? fail() : Math.acos(x) / RAD;
    case "atan":
      return Math.atan(x) / RAD;
  }
}

function parse(tokens: Token[]): number {
  let pos = 0;
  const peek = () => tokens[pos];

  // expr = term (("+" | "-") term)*
  function expr(): number {
    let value = term();
    for (let t = peek(); t?.t === "op" && (t.v === "+" || t.v === "-"); t = peek()) {
      pos += 1;
      const right = term();
      value = finite(t.v === "+" ? value + right : value - right);
    }
    return value;
  }

  // term = unary (("*" | "/" | implicit) power)*
  function term(): number {
    let value = unary();
    for (;;) {
      const t = peek();
      if (t?.t === "op" && (t.v === "*" || t.v === "/")) {
        pos += 1;
        const right = unary();
        if (t.v === "/" && right === 0) fail();
        value = finite(t.v === "*" ? value * right : value / right);
      } else if (t && (t.t === "(" || t.t === "sqrt" || t.t === "fn")) {
        // 2(3+1), 2sin(30). A bare number after a value is an error.
        value = finite(value * power());
      } else return value;
    }
  }

  // unary = ("-" | "+") unary | power   (so -3^2 = -9)
  function unary(): number {
    const t = peek();
    if (t?.t === "op" && (t.v === "-" || t.v === "+")) {
      pos += 1;
      const value = unary();
      return t.v === "-" ? -value : value;
    }
    return power();
  }

  // power = postfix ("^" unary)?   (right associative)
  function power(): number {
    const base = postfix();
    const t = peek();
    if (t?.t === "op" && t.v === "^") {
      pos += 1;
      return finite(base ** unary());
    }
    return base;
  }

  // postfix = atom "²"*
  function postfix(): number {
    let value = atom();
    while (peek()?.t === "sq") {
      pos += 1;
      value = finite(value * value);
    }
    return value;
  }

  // The operand of √ and sin/cos/tan: a number or bracket, optionally signed.
  function operand(): number {
    const t = peek();
    if (t?.t === "op" && (t.v === "-" || t.v === "+")) {
      pos += 1;
      const value = operand();
      return t.v === "-" ? -value : value;
    }
    return atom();
  }

  function atom(): number {
    const t = tokens[pos];
    if (!t) return fail();
    pos += 1;
    switch (t.t) {
      case "num":
        return t.v;
      case "(": {
        const value = expr();
        if (peek()?.t !== ")") fail();
        pos += 1;
        return value;
      }
      case "sqrt": {
        const x = operand();
        return x < 0 ? fail() : Math.sqrt(x);
      }
      case "fn":
        return finite(applyFn(t.v, operand()));
      default:
        return fail();
    }
  }

  const value = expr();
  if (pos !== tokens.length) fail();
  return value;
}

export function evaluate(input: string): CalcResult {
  if (input.length > MAX_LENGTH || input.trim() === "") return { ok: false };
  try {
    const raw = parse(tokenize(input));
    if (!Number.isFinite(raw)) return { ok: false };
    // Drop float noise such as 0.1 + 0.2.
    const value = Number(raw.toPrecision(12));
    return { ok: true, value: value === 0 ? 0 : value };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false };
    throw error;
  }
}

const minus = (text: string) => text.replace(/-/g, "−");

/** At most 6 significant figures; reads back through `evaluate`. */
export function formatResult(value: number): string {
  if (value === 0 || !Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  if (abs < 1e-4 || abs >= 1e7) {
    const [mantissa, exponent] = value.toExponential(5).split("e");
    const digits = mantissa.includes(".") ? mantissa.replace(/\.?0+$/, "") : mantissa;
    return minus(`${digits}×10^${Number(exponent)}`);
  }
  return minus(String(Number(value.toPrecision(6))));
}
