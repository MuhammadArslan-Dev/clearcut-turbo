import { describe, expect, it } from "vitest";
import { getPhoneValidationError, isFakeMobileNumber } from "@clearcut/auth/validators";

// Phase 152: isFakeMobileNumber (/start + the shared login modal). Lives in landing because packages/auth has no test
// runner (same as auth-form-interacted.test.ts). Numbers below are made-up patterns, not anyone's number.

describe("isFakeMobileNumber: real-looking and 'fancy' numbers pass", () => {
  it.each([
    "9810009000", // 5 zeros spread out: blocked by the old "any digit 5+ times" rule
    "9999012345", // fancy prefix
    "9000012345",
    "9810000000", // VIP-style, 7 zeros in a row
    "7000000123", // 6 zeros in a row
    "9898989812", // alternating, but not throughout
    "9876543211", // descending, but not all the way
    "6789012344",
    "9812345670",
    "6398127450",
    "8888812345",
    "9999999012", // 7 nines in a row
    "7777700000",
    "9090909091",
  ])("%s is not fake", (n) => {
    expect(isFakeMobileNumber(n)).toBe(false);
    expect(getPhoneValidationError(n)).toBeNull();
  });
});

describe("isFakeMobileNumber: clearly fake numbers fail", () => {
  it.each([
    "9999999999", // all same
    "6666666666",
    "9000000000", // run of 9
    "9999999990", // run of 9
    "7777777771", // run of 8
    "6000000001", // run of 8
    "9876543210", // straight descending
    "6789012345", // straight ascending (mod 10)
    "8901234567",
    "9898989898", // two digits alternating throughout
    "7070707070",
  ])("%s is fake", (n) => {
    expect(isFakeMobileNumber(n)).toBe(true);
    expect(getPhoneValidationError(n)).toBe("fake_number");
  });

  it("only full 10-digit strings are judged", () => {
    expect(isFakeMobileNumber("99999")).toBe(false);
    expect(isFakeMobileNumber("")).toBe(false);
  });
});

describe("false-reject rate on random valid numbers", () => {
  it("rejects well under 0.1% of random 6-9 numbers (old rule: ~1.5%)", () => {
    // Deterministic LCG so the test never flakes.
    let seed = 152;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let rejected = 0;
    const total = 100_000;
    for (let i = 0; i < total; i++) {
      let n = String(6 + Math.floor(rnd() * 4));
      for (let j = 0; j < 9; j++) n += Math.floor(rnd() * 10);
      if (isFakeMobileNumber(n)) rejected++;
    }
    expect(rejected / total).toBeLessThan(0.001);
  });
});
