import assert from "node:assert/strict";
import test from "node:test";

import {
  emailConfigSchema,
} from "./email-config.js";

test(
  "console mode does not require SMTP credentials",
  () => {
    const result =
      emailConfigSchema.parse({
        EMAIL_DELIVERY_MODE:
          "console",

        SMTP_HOST:
          "",

        SMTP_USER:
          "",

        SMTP_PASSWORD:
          "",
      });

    assert.equal(
      result.EMAIL_DELIVERY_MODE,
      "console",
    );

    assert.equal(
      result.SMTP_HOST,
      undefined,
    );

    assert.equal(
      result.SMTP_USER,
      undefined,
    );

    assert.equal(
      result.SMTP_PASSWORD,
      undefined,
    );
  },
);

test(
  "SMTP mode accepts complete configuration",
  () => {
    const result =
      emailConfigSchema.parse({
        EMAIL_DELIVERY_MODE:
          "smtp",

        EMAIL_FROM_NAME:
          "RENTpilot",

        EMAIL_FROM_ADDRESS:
          "no-reply@example.com",

        SMTP_HOST:
          "smtp.example.com",

        SMTP_PORT:
          "587",

        SMTP_SECURE:
          "false",

        SMTP_USER:
          "smtp-user",

        SMTP_PASSWORD:
          "smtp-password",
      });

    assert.equal(
      result.SMTP_PORT,
      587,
    );

    assert.equal(
      result.SMTP_SECURE,
      false,
    );
  },
);

test(
  "SMTP mode rejects missing required credentials",
  () => {
    const result =
      emailConfigSchema.safeParse({
        EMAIL_DELIVERY_MODE:
          "smtp",
      });

    assert.equal(
      result.success,
      false,
    );

    if (
      result.success
    ) {
      return;
    }

    const paths =
      result.error.issues.map(
        (issue) =>
          issue.path.join("."),
      );

    assert.ok(
      paths.includes(
        "SMTP_HOST",
      ),
    );

    assert.ok(
      paths.includes(
        "SMTP_USER",
      ),
    );

    assert.ok(
      paths.includes(
        "SMTP_PASSWORD",
      ),
    );

    assert.ok(
      paths.includes(
        "EMAIL_FROM_ADDRESS",
      ),
    );
  },
);

test(
  "SMTP port must be within the TCP port range",
  () => {
    const result =
      emailConfigSchema.safeParse({
        EMAIL_DELIVERY_MODE:
          "console",

        SMTP_PORT:
          "70000",
      });

    assert.equal(
      result.success,
      false,
    );
  },
);

test(
  "SMTP secure converts string boolean",
  () => {
    const result =
      emailConfigSchema.parse({
        EMAIL_DELIVERY_MODE:
          "console",

        SMTP_SECURE:
          "true",
      });

    assert.equal(
      result.SMTP_SECURE,
      true,
    );
  },
);
