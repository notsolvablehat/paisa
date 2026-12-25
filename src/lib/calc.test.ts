import { describe, expect, it } from "vitest";
import { evaluateSum, readDraft } from "./calc";
import { splitEvenly } from "./money";

const read = (raw: string, caret = raw.length, sums = true) =>
  readDraft(raw, caret, { digits: 2, decimal: ".", group: ",", sums });

describe("evaluateSum", () => {
  it("adds, subtracts, and does × and ÷ first", () => {
    expect(evaluateSum("20+100+120+80", 2)).toBe(32_000);
    expect(evaluateSum("500-120.50", 2)).toBe(37_950);
    expect(evaluateSum("20+3*40", 2)).toBe(14_000);
    expect(evaluateSum("100-60/3", 2)).toBe(8_000);
  });
  it("keeps paise exact and rounds only at the end", () => {
    expect(evaluateSum("0.1+0.2", 2)).toBe(30);
    expect(evaluateSum("100/3", 2)).toBe(3_333);
    expect(evaluateSum("10/3*3", 2)).toBe(1_000);
  });
  it("ignores an unfinished end, and handles zero and negatives", () => {
    expect(evaluateSum("20+", 2)).toBe(2_000);
    expect(evaluateSum("", 2)).toBeNull();
    expect(evaluateSum("20/0", 2)).toBeNull();
    expect(evaluateSum("20-50", 2)).toBe(-3_000);
  });
});

describe("readDraft", () => {
  it("reads grouped numbers and the glyphs the field shows", () => {
    expect(read("1,000+20×3−5÷2")?.draft).toBe("1000+20*3-5/2");
  });
  it("drops a leading operator and lets a second one replace the first", () => {
    expect(read("+20")).toEqual({ draft: "20", before: 2 });
    expect(read("20+-")).toEqual({ draft: "20-", before: 3 });
  });
  it("tidies zeros and settled decimals", () => {
    expect(read("007")).toEqual({ draft: "7", before: 1 });
    expect(read("00")).toEqual({ draft: "0", before: 1 });
    expect(read(".")).toEqual({ draft: "0.", before: 2 });
    expect(read("100.00+")).toEqual({ draft: "100+", before: 4 });
    expect(read("100.50+.5")?.draft).toBe("100.50+0.5");
  });
  it("counts characters before a caret in the middle", () => {
    expect(read("1,234+5", 3)).toEqual({ draft: "1234+5", before: 2 });
  });
  it("refuses a third decimal and very long sums, and ignores operators when off", () => {
    expect(read("20+1.234")).toBeNull();
    expect(read("10+".repeat(20))).toBeNull();
    expect(read("20+5", 4, false)?.draft).toBe("205");
  });
});

describe("splitEvenly", () => {
  it("always adds back up to the amount", () => {
    expect(splitEvenly(20_000, 2)).toEqual([10_000, 10_000]);
    expect(splitEvenly(20_000, 3)).toEqual([6_667, 6_667, 6_666]);
  });
});
