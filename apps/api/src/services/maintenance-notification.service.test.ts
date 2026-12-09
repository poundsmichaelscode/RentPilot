import assert from "node:assert/strict";
import test from "node:test";

import {
  humanizeMaintenanceStatus,
} from "../domain/maintenance-notification.js";

test(
  "humanizes maintenance lifecycle status",
  () => {
    assert.equal(
      humanizeMaintenanceStatus(
        "IN_PROGRESS",
      ),
      "In Progress",
    );

    assert.equal(
      humanizeMaintenanceStatus(
        "RESOLVED",
      ),
      "Resolved",
    );

    assert.equal(
      humanizeMaintenanceStatus(
        "WAITING",
      ),
      "Waiting",
    );
  },
);
