import { describe, expect, it } from "vitest";
import { isSha256Hex, sha256Hex } from "../pdf-blob";

describe("PDF fingerprints", () => {
  it("hashes bytes to lowercase hex SHA-256", async () => {
    const abc = new TextEncoder().encode("abc");
    expect(await sha256Hex(abc)).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("accepts only 64-character lowercase hex", () => {
    expect(isSha256Hex("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")).toBe(true);
    expect(isSha256Hex("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD")).toBe(false);
    expect(isSha256Hex("abc")).toBe(false);
    expect(isSha256Hex("' OR 1=1 --")).toBe(false);
  });
});
