import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { normalizeTransactionReference, receiptFingerprint, validTransactionReference } from "./receipt-identity";
describe("transfer receipt deduplication", () => {
 it("treats spacing, hyphens, case and Arabic digits as the same transfer", () => {
  assert.equal(normalizeTransactionReference(" ab-١٢٣ ۴۵۶ "), "AB123456");
  assert.equal(normalizeTransactionReference("AB123456"), "AB123456");
 });
 it("rejects missing or unsafe transfer identifiers", () => {
  assert.equal(validTransactionReference(""), false);
  assert.equal(validTransactionReference("ABC,123"), false);
  assert.equal(validTransactionReference("AB123456"), true);
 });
 it("identifies the same file bytes independently of filename", async () => {
  const bytes = new TextEncoder().encode("abc");
  assert.equal(await receiptFingerprint(bytes), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(await receiptFingerprint(bytes), await receiptFingerprint(new Uint8Array([97, 98, 99])));
  assert.notEqual(await receiptFingerprint(bytes), await receiptFingerprint(new TextEncoder().encode("abd")));
 });
});
