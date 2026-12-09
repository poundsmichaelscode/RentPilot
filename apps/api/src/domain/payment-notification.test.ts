import assert from "node:assert/strict";
import test from "node:test";

import {
  formatPaymentAmount,
  humanizePaymentMethod,
  paymentReceiptContent,
  paymentRecordedContent,
} from "./payment-notification.js";

test(
  "humanizes payment methods",
  () => {
    assert.equal(
      humanizePaymentMethod(
        "BANK_TRANSFER",
      ),
      "Bank Transfer",
    );
  },
);

test(
  "formats payment amounts",
  () => {
    assert.equal(
      formatPaymentAmount(
        125000,
      ),
      "125,000.00",
    );
  },
);

test(
  "renders payment recorded content",
  () => {
    const result =
      paymentRecordedContent({
        amount:
          125000,

        paymentDate:
          "2026-09-24",

        paymentMethod:
          "BANK_TRANSFER",
      });

    assert.match(
      result.message,
      /125,000\.00/,
    );

    assert.match(
      result.message,
      /Bank Transfer/,
    );
  },
);

test(
  "renders receipt content",
  () => {
    const result =
      paymentReceiptContent({
        amount:
          125000,

        receiptNumber:
          "RCP-TEST-001",
      });

    assert.match(
      result.message,
      /RCP-TEST-001/,
    );
  },
);
