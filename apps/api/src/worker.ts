import "./config/env.js";

import {
  notificationWorker,
} from "./workers/notification.worker.js";

import {
  runRentReminderCycle,
} from "./services/rent-reminder.service.js";

import {
  runLeaseExpiryCycle,
} from "./services/lease-expiry.service.js";
import {
  runNotificationDeliveryReconciliation,
} from "./services/notification-delivery-reconciliation.service.js";

const scanInterval =
  Math.max(
    Number(
      process.env
        .RENT_REMINDER_SCAN_INTERVAL_MS ??
        900000,
    ),
    60000,
  );

let timer:
  NodeJS.Timeout | null =
  null;

let reminderScanRunning =
  false;

async function scanRentReminders() {
  if (
    reminderScanRunning
  ) {
    return;
  }

  reminderScanRunning =
    true;

  try {
    const runCycleSafely =
      async <T>(
        label: string,
        cycle: () => Promise<T>,
      ) => {
        try {
          return {
            ok: true as const,
            result:
              await cycle(),
          };
        } catch (error) {
          console.error(
            `${label} failed:`,
            error,
          );

          return {
            ok: false as const,
            error:
              error instanceof Error
                ? error.message
                : String(error),
          };
        }
      };

    const rentReminders =
      await runCycleSafely(
        "Rent reminder scan",
        runRentReminderCycle,
      );

    const leaseExpiry =
      await runCycleSafely(
        "Lease expiry scan",
        runLeaseExpiryCycle,
      );

    const notificationDeliveries =
      await runCycleSafely(
        "Notification delivery reconciliation",
        runNotificationDeliveryReconciliation,
      );

    console.log(
      "RENTpilot automation scan complete.",
      {
        rentReminders,
        leaseExpiry,
        notificationDeliveries,
      },
    );
  } finally {
    reminderScanRunning =
      false;
  }
}

async function start() {
  console.log(
    "RENTpilot background worker starting...",
  );

  await scanRentReminders();

  timer =
    setInterval(
      () => {
        void scanRentReminders();
      },
      scanInterval,
    );
}

async function shutdown(
  signal: string,
) {
  console.log(
    `${signal} received. Closing worker...`,
  );

  if (timer) {
    clearInterval(timer);
  }

  await notificationWorker.close();

  process.exit(0);
}

process.on(
  "SIGINT",
  () => {
    void shutdown("SIGINT");
  },
);

process.on(
  "SIGTERM",
  () => {
    void shutdown("SIGTERM");
  },
);

void start();
