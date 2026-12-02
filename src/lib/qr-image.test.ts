import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_QR_IMAGE_BYTES, qrImageTooLarge } from "./qr-image";

describe("qr image limit", () => {
  it("rejects an image larger than 4 MB before it is decoded", () => {
    assert.equal(qrImageTooLarge(MAX_QR_IMAGE_BYTES), false);
    assert.equal(qrImageTooLarge(MAX_QR_IMAGE_BYTES + 1), true);
    assert.equal(qrImageTooLarge(Number.POSITIVE_INFINITY), true);
  });
});