import assert from "node:assert/strict";
import test from "node:test";

import {
  addDays,
  daysUntilLeaseExpiry,
  leaseExpiryContent,
  leaseExpiryThreshold,
} from "./lease-expiry.js";

test(
  "calculates lease days remaining",
  () => {
    assert.equal(
      daysUntilLeaseExpiry(
        "2026-10-23",
        "2026-09-23",
      ),
      30,
    );

    assert.equal(
      daysUntilLeaseExpiry(
        "2026-09-23",
        "2026-09-23",
      ),
      0,
    );
  },
);

test(
  "recognises configured reminder thresholds",
  () => {
    for (
      const threshold of
      [30, 14, 7, 1, 0]
    ) {
      assert.equal(
        leaseExpiryThreshold(
          threshold,
        ),
        threshold,
      );
    }

    assert.equal(
      leaseExpiryThreshold(6),
      null,
    );

    assert.equal(
      leaseExpiryThreshold(-1),
      null,
    );
  },
);

test(
  "adds UTC calendar days",
  () => {
    assert.equal(
      addDays(
        "2026-09-23",
        30,
      ),
      "2026-10-23",
    );
  },
);

test(
  "renders expiry copy",
  () => {
    assert.match(
      leaseExpiryContent({
        tenantName:
          "Test Tenant",

        endDate:
          "2026-10-23",

        daysRemaining:
          30,
      }).message,
      /30 days/,
    );

    assert.match(
      leaseExpiryContent({
        tenantName:
          "Test Tenant",

        endDate:
          "2026-09-23",

        daysRemaining:
          0,
      }).title,
      /expires today/,
    );
  },
);
