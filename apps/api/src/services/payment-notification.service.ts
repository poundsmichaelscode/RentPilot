import {
  supabase,
} from "../config/supabase.js";

import {
  paymentReceiptContent,
  paymentRecordedContent,
} from "../domain/payment-notification.js";

import {
  queueEmailDelivery,
} from "../queues/notification.queue.js";

import {
  createNotification,
} from "./notification.service.js";

type NotifyRentPaymentTenantInput = {
  organisationId: string;
  actorUserId: string;
  paymentId: string;
  receiptId: string;
  receiptNumber: string;
};

async function queueSafely(
  input: {
    notificationId: string;
    destination: string;
  },
) {
  try {
    await queueEmailDelivery({
      notificationId:
        input.notificationId,

      destination:
        input.destination,
    });

    return true;
  } catch (error) {
    console.error(
      "Failed to queue payment notification email.",
      {
        notificationId:
          input.notificationId,

        error,
      },
    );

    return false;
  }
}

export async function notifyRentPaymentTenant(
  input: NotifyRentPaymentTenantInput,
) {
  const {
    data: payment,
    error: paymentError,
  } = await supabase
    .from("rent_payments")
    .select(
      `
      id,
      organisation_id,
      lease_id,
      rent_charge_id,
      amount,
      payment_date,
      payment_method,
      reference
      `,
    )
    .eq(
      "id",
      input.paymentId,
    )
    .eq(
      "organisation_id",
      input.organisationId,
    )
    .maybeSingle();

  if (paymentError) {
    throw paymentError;
  }

  if (!payment) {
    throw new Error(
      "Payment was not found for notification delivery.",
    );
  }

  const {
    data: receipt,
    error: receiptError,
  } = await supabase
    .from("receipts")
    .select(
      `
      id,
      organisation_id,
      payment_id,
      receipt_number
      `,
    )
    .eq(
      "id",
      input.receiptId,
    )
    .eq(
      "organisation_id",
      input.organisationId,
    )
    .eq(
      "payment_id",
      payment.id,
    )
    .maybeSingle();

  if (receiptError) {
    throw receiptError;
  }

  if (!receipt) {
    throw new Error(
      "Receipt was not found for notification delivery.",
    );
  }

  const {
    data: lease,
    error: leaseError,
  } = await supabase
    .from("leases")
    .select(
      "id,tenant_id",
    )
    .eq(
      "id",
      payment.lease_id,
    )
    .eq(
      "organisation_id",
      input.organisationId,
    )
    .maybeSingle();

  if (leaseError) {
    throw leaseError;
  }

  if (!lease) {
    throw new Error(
      "Payment lease was not found.",
    );
  }

  const {
    data: tenant,
    error: tenantError,
  } = await supabase
    .from("tenants")
    .select(
      "id,profile_id",
    )
    .eq(
      "id",
      lease.tenant_id,
    )
    .eq(
      "organisation_id",
      input.organisationId,
    )
    .maybeSingle();

  if (tenantError) {
    throw tenantError;
  }

  if (!tenant?.profile_id) {
    return {
      paymentNotificationId:
        null,

      receiptNotificationId:
        null,

      queued:
        0,

      skipped:
        true,
    };
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select(
      "id,email",
    )
    .eq(
      "id",
      tenant.profile_id,
    )
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (!profile) {
    throw new Error(
      "Tenant profile was not found.",
    );
  }

  const recordedContent =
    paymentRecordedContent({
      amount:
        payment.amount,

      paymentDate:
        payment.payment_date,

      paymentMethod:
        payment.payment_method,
    });

  const paymentNotification =
    await createNotification({
      organisationId:
        input.organisationId,

      recipientUserId:
        profile.id,

      actorUserId:
        input.actorUserId,

      type:
        "PAYMENT_RECORDED",

      title:
        recordedContent.title,

      message:
        recordedContent.message,

      resourceType:
        "rent_payment",

      resourceId:
        payment.id,

      metadata: {
        paymentId:
          payment.id,

        rentChargeId:
          payment.rent_charge_id,

        amount:
          payment.amount,

        paymentDate:
          payment.payment_date,

        paymentMethod:
          payment.payment_method,

        receiptId:
          receipt.id,
      },

      dedupeKey:
        `payment:${payment.id}:recorded`,
    });

  const receiptContent =
    paymentReceiptContent({
      amount:
        payment.amount,

      receiptNumber:
        receipt.receipt_number ??
        input.receiptNumber,
    });

  const receiptNotification =
    await createNotification({
      organisationId:
        input.organisationId,

      recipientUserId:
        profile.id,

      actorUserId:
        input.actorUserId,

      type:
        "PAYMENT_RECEIPT",

      title:
        receiptContent.title,

      message:
        receiptContent.message,

      resourceType:
        "receipt",

      resourceId:
        receipt.id,

      metadata: {
        paymentId:
          payment.id,

        receiptId:
          receipt.id,

        receiptNumber:
          receipt.receipt_number ??
          input.receiptNumber,

        amount:
          payment.amount,
      },

      dedupeKey:
        `receipt:${receipt.id}:issued`,
    });

  let queued = 0;

  if (profile.email) {
    const paymentQueued =
      await queueSafely({
        notificationId:
          paymentNotification.id,

        destination:
          profile.email,
      });

    if (paymentQueued) {
      queued += 1;
    }

    const receiptQueued =
      await queueSafely({
        notificationId:
          receiptNotification.id,

        destination:
          profile.email,
      });

    if (receiptQueued) {
      queued += 1;
    }
  }

  return {
    paymentNotificationId:
      paymentNotification.id,

    receiptNotificationId:
      receiptNotification.id,

    queued,

    skipped:
      false,
  };
}
