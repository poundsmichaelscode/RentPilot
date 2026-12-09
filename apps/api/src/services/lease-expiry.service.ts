import {
  supabase,
} from "../config/supabase.js";

import {
  queueEmailDelivery,
} from "../queues/notification.queue.js";

import {
  addDays,
  dateOnly,
  daysUntilLeaseExpiry,
  leaseExpiryContent,
  leaseExpiryThreshold,
} from "../domain/lease-expiry.js";

import {
  createNotification,
} from "./notification.service.js";

export async function runLeaseExpiryCycle(
  referenceDate =
    new Date(),
) {
  const today =
    dateOnly(
      referenceDate,
    );

  const searchTo =
    addDays(
      today,
      30,
    );

  const {
    data: leases,
    error: leaseError,
  } = await supabase
    .from("leases")
    .select(
      `
      id,
      organisation_id,
      tenant_id,
      end_date,
      status
      `,
    )
    .in(
      "status",
      [
        "ACTIVE",
        "EXPIRING_SOON",
      ],
    )
    .gte(
      "end_date",
      today,
    )
    .lte(
      "end_date",
      searchTo,
    );

  if (leaseError) {
    throw leaseError;
  }

  let matched = 0;
  let notifications = 0;
  let queued = 0;
  let skipped = 0;

  for (
    const lease of
    leases ?? []
  ) {
    const daysRemaining =
      daysUntilLeaseExpiry(
        lease.end_date,
        today,
      );

    const threshold =
      leaseExpiryThreshold(
        daysRemaining,
      );

    if (
      threshold === null
    ) {
      continue;
    }

    matched += 1;

    const {
      data: tenant,
      error: tenantError,
    } = await supabase
      .from("tenants")
      .select(
        `
        id,
        full_name,
        profile_id
        `,
      )
      .eq(
        "id",
        lease.tenant_id,
      )
      .eq(
        "organisation_id",
        lease.organisation_id,
      )
      .maybeSingle();

    if (tenantError) {
      throw tenantError;
    }

    if (
      !tenant?.profile_id
    ) {
      skipped += 1;
      continue;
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
      skipped += 1;
      continue;
    }

    const content =
      leaseExpiryContent({
        tenantName:
          tenant.full_name ??
          "Tenant",

        endDate:
          lease.end_date,

        daysRemaining,
      });

    const notification =
      await createNotification({
        organisationId:
          lease.organisation_id,

        recipientUserId:
          profile.id,

        type:
          "LEASE_EXPIRING",

        title:
          content.title,

        message:
          content.message,

        resourceType:
          "lease",

        resourceId:
          lease.id,

        metadata: {
          leaseId:
            lease.id,

          endDate:
            lease.end_date,

          daysRemaining,
        },

        dedupeKey:
          `lease:${lease.id}:expiry:${lease.end_date}:${threshold}`,
      });

    notifications += 1;

    if (!profile.email) {
      skipped += 1;
      continue;
    }

    await queueEmailDelivery({
      notificationId:
        notification.id,

      destination:
        profile.email,
    });

    queued += 1;
  }

  return {
    scanned:
      leases?.length ?? 0,

    matched,
    notifications,
    queued,
    skipped,
  };
}
