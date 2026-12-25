/**
 * Sums typed straight into an amount field ("20+100+120.5"). A draft is what's typed in a plain form:
 * digits, "." and the operators + - * /, with no grouping, never starting with an operator and never
 * holding two in a row.
 */

const OPERATOR = /[+\-*/]/;
/** What people type or paste, and the glyphs the field shows, mapped to the plain operators. */
const TO_PLAIN: Record<string, string> = { "+": "+", "-": "-", "−": "-", "–": "-", "*": "*", "×": "*", x: "*", X: "*", "/": "/", "÷": "/" };
const TO_GLYPH: Record<string, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

/** Longest sum the field takes, in characters; beyond this it would be too small to read. */
const MAX_SUM_LENGTH = 40;
const MAX_INTEGER_DIGITS = 12;

export const isSum = (draft: string) => OPERATOR.test(draft);
export const isOperatorChar = (char: string) => char in TO_PLAIN;
export const operatorGlyph = (operator: string) => TO_GLYPH[operator] ?? operator;
/** "20+5" → ["20", "+", "5"]; a trailing operator is followed by "". */
export const sumTokens = (draft: string) => draft.split(/([+\-*/])/);

/**
 * Works out a draft in minor units (paise for `digits` 2), × and ÷ before + and −, rounded once at the end.
 * An operator with nothing after it yet is ignored. Null when empty or dividing by zero; can be negative.
 */
export function evaluateSum(draft: string, digits: number): number | null {
  const scale = 10 ** digits;
  const tokens = sumTokens(draft);
  if (tokens[tokens.length - 1] === "") tokens.splice(-2);
  if (!tokens.length) return null;
  const minor = (text: string) => {
    const [whole, fraction = ""] = text.split(".");
    return Number(whole || "0") * scale + Number(fraction.padEnd(digits, "0").slice(0, digits) || "0");
  };
  let total = 0;
  let term = minor(tokens[0]!);
  for (let i = 1; i < tokens.length; i += 2) {
    const operator = tokens[i];
    const next = minor(tokens[i + 1]!);
    if (operator === "*") term = (term * next) / scale;
    else if (operator === "/") {
      if (next === 0) return null;
      term = (term * scale) / next;
    } else {
      total += term;
      term = operator === "-" ? -next : next;
    }
  }
  // `+ 0` turns -0 into 0.
  return Math.round(total + term) + 0;
}

type Kept = { char: string; before: boolean };

/**
 * Reads what an amount field holds into a draft. `before` counts the draft's characters ahead of the caret,
 * so the caret can return to the same spot once grouping is redrawn. Null refuses the change (too long, or
 * too many decimals). Operators are dropped unless `sums` is on.
 */
export function readDraft(
  raw: string,
  caret: number,
  { digits, decimal, group, sums }: { digits: number; decimal: string; group: string; sums: boolean },
): { draft: string; before: number } | null {
  const out: Kept[] = [];
  let number: Kept[] = [];

  /** Tidies the number just read (leading zeros, a bare ".") and adds it. False when it doesn't fit. */
  const endNumber = (more: boolean) => {
    const dot = number.findIndex((k) => k.char === ".");
    let whole = dot < 0 ? number : number.slice(0, dot);
    let fraction = dot < 0 ? [] : number.slice(dot);
    number = [];
    if (fraction.length - 1 > digits) return false;
    const first = whole.findIndex((k) => k.char !== "0");
    whole = first < 0 ? whole.slice(-1) : whole.slice(first);
    if (whole.length > MAX_INTEGER_DIGITS) return false;
    if (!whole.length && fraction.length) whole = [{ char: "0", before: fraction[0]!.before }];
    // A settled "100.00" reads as 100 once it's part of a sum.
    if (more && fraction.length === digits + 1 && fraction.slice(1).every((k) => k.char === "0")) fraction = [];
    out.push(...whole, ...fraction);
    return true;
  };

  for (let i = 0; i < raw.length; i++) {
    const char = raw[i]!;
    const before = i < caret;
    if (/\d/.test(char)) number.push({ char, before });
    else if ((char === decimal || (char === "." && group !== ".")) && digits > 0) {
      if (!number.some((k) => k.char === ".")) number.push({ char: ".", before });
    } else if (sums && isOperatorChar(char)) {
      if (!endNumber(true)) return null;
      if (!out.length) continue;
      // A second operator in a row replaces the first.
      if (OPERATOR.test(out[out.length - 1]!.char)) out.pop();
      out.push({ char: TO_PLAIN[char]!, before });
    }
  }
  if (!endNumber(false)) return null;
  const draft = out.map((k) => k.char).join("");
  if (isSum(draft) && draft.length > MAX_SUM_LENGTH) return null;
  return { draft, before: out.filter((k) => k.before).length };
}
