import assert from "node:assert/strict";
import test from "node:test";

import {
  renderNotificationEmail,
} from "./email-template.service.js";

test(
  "renders a rent reminder with tenant payment action",
  () => {
    const email =
      renderNotificationEmail({
        type:
          "RENT_DUE_SOON",

        title:
          "Rent payment due soon",

        message:
          "Your rent is due shortly.",
      });

    assert.equal(
      email.subject,
      "Rent payment due soon",
    );

    assert.equal(
      email.text,
      "Your rent is due shortly.",
    );

    assert.match(
      email.html,
      /RENTpilot/,
    );

    assert.match(
      email.html,
      /\/tenant\/payments/,
    );

    assert.match(
      email.html,
      /View rent account/,
    );
  },
);

test(
  "escapes untrusted notification content",
  () => {
    const email =
      renderNotificationEmail({
        type:
          "SYSTEM",

        title:
          `<script>alert("title")</script>`,

        message:
          `<img src=x onerror="alert(1)">`,
      });

    assert.doesNotMatch(
      email.html,
      /<script>/,
    );

    assert.doesNotMatch(
      email.html,
      /<img src=x/,
    );

    assert.match(
      email.html,
      /&lt;script&gt;/,
    );

    assert.match(
      email.html,
      /&lt;img/,
    );
  },
);

test(
  "renders lease expiry link",
  () => {
    const email =
      renderNotificationEmail({
        type:
          "LEASE_EXPIRING",

        title:
          "Lease expiring soon",

        message:
          "Your lease will expire soon.",
      });

    assert.match(
      email.html,
      /\/tenant\/lease/,
    );

    assert.match(
      email.html,
      /View lease/,
    );
  },
);

test(
  "renders document link",
  () => {
    const email =
      renderNotificationEmail({
        type:
          "DOCUMENT_SHARED",

        title:
          "Document shared",

        message:
          "A document is available.",
      });

    assert.match(
      email.html,
      /\/tenant\/documents/,
    );
  },
);

test(
  "renders payment receipt action",
  () => {
    const result =
      renderNotificationEmail({
        type:
          "PAYMENT_RECEIPT",

        title:
          "Your payment receipt is ready",

        message:
          "Receipt RCP-001 is ready.",
      });

    assert.match(
      result.html,
      /\/tenant\/payments/,
    );

    assert.match(
      result.html,
      /View rent account/,
    );
  },
);
