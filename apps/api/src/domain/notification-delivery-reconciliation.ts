export type NotificationDeliveryStatus =
  | "PENDING"
  | "QUEUED"
  | "PROCESSING"
  | "SENT"
  | "FAILED"
  | "CANCELLED";

export type DeliveryReconciliationInput = {
  status: NotificationDeliveryStatus;
  attempt_count: number | null;
  max_attempts: number | null;
  created_at: string;
  processing_at: string | null;
};

export type DeliveryReconciliationDecision =
  | "TERMINAL"
  | "EXHAUSTED"
  | "NOT_READY"
  | "RECONCILE";

const PENDING_GRACE_MS =
  60 * 1000;

const PROCESSING_STALE_MS =
  10 * 60 * 1000;

export function remainingDeliveryAttempts(
  input: Pick<
    DeliveryReconciliationInput,
    "attempt_count" | "max_attempts"
  >,
) {
  const attemptCount =
    Number(
      input.attempt_count ?? 0,
    );

  const maxAttempts =
    Number(
      input.max_attempts ?? 5,
    );

  return Math.max(
    maxAttempts - attemptCount,
    0,
  );
}

export function classifyNotificationDelivery(
  input: DeliveryReconciliationInput,
  now = new Date(),
): DeliveryReconciliationDecision {
  if (
    input.status === "SENT" ||
    input.status === "CANCELLED"
  ) {
    return "TERMINAL";
  }

  if (
    remainingDeliveryAttempts(
      input,
    ) <= 0
  ) {
    return "EXHAUSTED";
  }

  const nowMs =
    now.getTime();

  if (
    input.status === "PENDING"
  ) {
    const createdMs =
      new Date(
        input.created_at,
      ).getTime();

    if (
      Number.isFinite(
        createdMs,
      ) &&
      nowMs - createdMs <
        PENDING_GRACE_MS
    ) {
      return "NOT_READY";
    }
  }

  if (
    input.status ===
    "PROCESSING"
  ) {
    if (
      input.processing_at
    ) {
      const processingMs =
        new Date(
          input.processing_at,
        ).getTime();

      if (
        Number.isFinite(
          processingMs,
        ) &&
        nowMs -
          processingMs <
          PROCESSING_STALE_MS
      ) {
        return "NOT_READY";
      }
    }
  }

  return "RECONCILE";
}
