import {
  supabase,
} from "../config/supabase.js";

import {
  notificationQueue,
  type NotificationJob,
} from "../queues/notification.queue.js";

import {
  classifyNotificationDelivery,
  remainingDeliveryAttempts,
  type NotificationDeliveryStatus,
} from "../domain/notification-delivery-reconciliation.js";

type DeliveryRow = {
  id: string;
  status:
    NotificationDeliveryStatus;
  attempt_count:
    number | null;
  max_attempts:
    number | null;
  created_at: string;
  queued_at:
    string | null;
  processing_at:
    string | null;
  failed_at:
    string | null;
};

const ACTIVE_QUEUE_STATES =
  new Set([
    "waiting",
    "delayed",
    "active",
    "prioritized",
    "waiting-children",
  ]);

async function markQueued(
  deliveryId: string,
  nowIso: string,
) {
  const {
    error,
  } = await supabase
    .from(
      "notification_deliveries",
    )
    .update({
      status: "QUEUED",
      queued_at: nowIso,
      processing_at: null,
      failed_at: null,
      last_error: null,
    })
    .eq(
      "id",
      deliveryId,
    );

  if (error) {
    throw error;
  }
}

async function markExhausted(
  delivery: DeliveryRow,
  nowIso: string,
) {
  const {
    error,
  } = await supabase
    .from(
      "notification_deliveries",
    )
    .update({
      status: "FAILED",
      failed_at: nowIso,
      automatic_retry_suppressed_at:
        nowIso,
    })
    .eq(
      "id",
      delivery.id,
    );

  if (error) {
    throw error;
  }
}

async function markAmbiguous(
  deliveryId: string,
  nowIso: string,
) {
  const {
    error,
  } = await supabase
    .from(
      "notification_deliveries",
    )
    .update({
      status: "FAILED",
      failed_at: nowIso,
      automatic_retry_suppressed_at:
        nowIso,
      last_error:
        "Queue job completed but delivery is not marked SENT; automatic resend suppressed.",
    })
    .eq(
      "id",
      deliveryId,
    );

  if (error) {
    throw error;
  }
}

export async function runNotificationDeliveryReconciliation(
  referenceDate =
    new Date(),
) {
  const nowIso =
    referenceDate.toISOString();

  const {
    data,
    error,
  } = await supabase
    .from(
      "notification_deliveries",
    )
    .select(
      `
      id,
      status,
      attempt_count,
      max_attempts,
      created_at,
      queued_at,
      processing_at,
      failed_at
      `,
    )
    .in(
      "status",
      [
        "PENDING",
        "QUEUED",
        "PROCESSING",
        "FAILED",
      ],
    )
    .is(
      "automatic_retry_suppressed_at",
      null,
    )
    .order(
      "created_at",
      {
        ascending: true,
      },
    )
    .limit(100);

  if (error) {
    throw error;
  }

  const deliveries =
    (data ?? []) as DeliveryRow[];

  const result = {
    scanned:
      deliveries.length,
    eligible: 0,
    requeued: 0,
    alreadyQueued: 0,
    exhausted: 0,
    ambiguous: 0,
    errors: 0,
  };

  for (
    const delivery
    of deliveries
  ) {
    try {
      const decision =
        classifyNotificationDelivery(
          delivery,
          referenceDate,
        );

      if (
        decision ===
        "NOT_READY" ||
        decision ===
        "TERMINAL"
      ) {
        continue;
      }

      if (
        decision ===
        "EXHAUSTED"
      ) {
        await markExhausted(
          delivery,
          nowIso,
        );

        result.exhausted +=
          1;

        continue;
      }

      result.eligible += 1;

      const existingJob =
        await notificationQueue
          .getJob(
            delivery.id,
          );

      if (existingJob) {
        const state =
          await existingJob
            .getState();

        if (
          ACTIVE_QUEUE_STATES.has(
            state,
          )
        ) {
          /*
           * Do not overwrite PROCESSING
           * while an active worker owns
           * the job.
           */
          if (
            state !==
            "active"
          ) {
            await markQueued(
              delivery.id,
              nowIso,
            );
          }

          result.alreadyQueued +=
            1;

          continue;
        }

        if (
          state ===
          "completed"
        ) {
          /*
           * A completed BullMQ job with a
           * non-SENT database row is
           * ambiguous: the external email
           * may already have been sent.
           *
           * Do not automatically resend,
           * because doing so can duplicate
           * a real customer email.
           */
          await markAmbiguous(
            delivery.id,
            nowIso,
          );

          result.ambiguous +=
            1;

          continue;
        }

        if (
          state ===
          "failed"
        ) {
          await existingJob.remove();
        } else {
          throw new Error(
            `Unsupported BullMQ state "${state}" for delivery ${delivery.id}.`,
          );
        }
      }

      const remainingAttempts =
        remainingDeliveryAttempts(
          delivery,
        );

      if (
        remainingAttempts <= 0
      ) {
        await markExhausted(
          delivery,
          nowIso,
        );

        result.exhausted +=
          1;

        continue;
      }

      await notificationQueue.add(
        "send-email",
        {
          deliveryId:
            delivery.id,
        } satisfies NotificationJob,
        {
          jobId:
            delivery.id,

          attempts:
            remainingAttempts,
        },
      );

      await markQueued(
        delivery.id,
        nowIso,
      );

      result.requeued += 1;
    } catch (error) {
      result.errors += 1;

      console.error(
        "Notification delivery reconciliation failed.",
        {
          deliveryId:
            delivery.id,

          error:
            error instanceof
            Error
              ? error.message
              : String(
                  error,
                ),
        },
      );
    }
  }

  return result;
}
