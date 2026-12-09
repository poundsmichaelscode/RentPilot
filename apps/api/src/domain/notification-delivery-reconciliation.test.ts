import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyNotificationDelivery,
  remainingDeliveryAttempts,
} from "./notification-delivery-reconciliation.js";

const now =
  new Date(
    "2026-09-26T22:00:00.000Z",
  );

const base = {
  attempt_count: 0,
  max_attempts: 5,
  created_at:
    "2026-09-26T21:50:00.000Z",
  processing_at: null,
};

test(
  "SENT and CANCELLED deliveries are terminal",
  () => {
    assert.equal(
      classifyNotificationDelivery(
        {
          ...base,
          status: "SENT",
        },
        now,
      ),
      "TERMINAL",
    );

    assert.equal(
      classifyNotificationDelivery(
        {
          ...base,
          status:
            "CANCELLED",
        },
        now,
      ),
      "TERMINAL",
    );
  },
);

test(
  "delivery with no attempts remaining is exhausted",
  () => {
    assert.equal(
      classifyNotificationDelivery(
        {
          ...base,
          status: "FAILED",
          attempt_count: 5,
          max_attempts: 5,
        },
        now,
      ),
      "EXHAUSTED",
    );
  },
);

test(
  "fresh PENDING delivery receives a grace period",
  () => {
    assert.equal(
      classifyNotificationDelivery(
        {
          ...base,
          status: "PENDING",
          created_at:
            "2026-09-26T21:59:30.000Z",
        },
        now,
      ),
      "NOT_READY",
    );
  },
);

test(
  "old PENDING delivery can be reconciled",
  () => {
    assert.equal(
      classifyNotificationDelivery(
        {
          ...base,
          status: "PENDING",
        },
        now,
      ),
      "RECONCILE",
    );
  },
);

test(
  "fresh PROCESSING delivery is not reclaimed",
  () => {
    assert.equal(
      classifyNotificationDelivery(
        {
          ...base,
          status:
            "PROCESSING",
          processing_at:
            "2026-09-26T21:55:00.000Z",
        },
        now,
      ),
      "NOT_READY",
    );
  },
);

test(
  "stale PROCESSING delivery is recoverable",
  () => {
    assert.equal(
      classifyNotificationDelivery(
        {
          ...base,
          status:
            "PROCESSING",
          processing_at:
            "2026-09-26T21:40:00.000Z",
        },
        now,
      ),
      "RECONCILE",
    );
  },
);

test(
  "FAILED delivery with attempts remaining is recoverable",
  () => {
    assert.equal(
      classifyNotificationDelivery(
        {
          ...base,
          status: "FAILED",
          attempt_count: 2,
          max_attempts: 5,
        },
        now,
      ),
      "RECONCILE",
    );
  },
);

test(
  "remaining attempts never falls below zero",
  () => {
    assert.equal(
      remainingDeliveryAttempts({
        attempt_count: 2,
        max_attempts: 5,
      }),
      3,
    );

    assert.equal(
      remainingDeliveryAttempts({
        attempt_count: 8,
        max_attempts: 5,
      }),
      0,
    );
  },
);
