import {
  supabase,
} from "../config/supabase.js";

import {
  humanizeMaintenanceStatus,
} from "../domain/maintenance-notification.js";

import {
  queueEmailDelivery,
} from "../queues/notification.queue.js";

import {
  createNotification,
} from "./notification.service.js";

type MaintenanceEvent =
  | "CREATED"
  | "STATUS_UPDATED";

type MaintenanceNotificationInput = {
  maintenanceId: string;
  organisationId: string;

  tenantId:
    | string
    | null
    | undefined;

  actorUserId?:
    | string
    | null;

  title: string;
  status: string;

  event:
    MaintenanceEvent;
};

async function queueDeliverySafely(
  notificationId: string,
  destination: string,
) {
  try {
    await queueEmailDelivery({
      notificationId,
      destination,
    });

    return {
      queued: true,
    };
  } catch (error) {
    /*
     * Do not roll back the maintenance
     * operation because Redis/SMTP is
     * temporarily unavailable.
     *
     * queueEmailDelivery creates the
     * delivery intent before enqueueing,
     * allowing recovery/retry later.
     */
    console.error(
      "Maintenance email queue failed:",
      error,
    );

    return {
      queued: false,
    };
  }
}

export async function notifyMaintenanceTenant(
  input:
    MaintenanceNotificationInput,
) {
  if (!input.tenantId) {
    return {
      skipped: true,
      reason:
        "NO_TENANT",
    } as const;
  }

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
      input.tenantId,
    )
    .eq(
      "organisation_id",
      input.organisationId,
    )
    .maybeSingle();

  if (tenantError) {
    throw tenantError;
  }

  if (
    !tenant?.profile_id
  ) {
    return {
      skipped: true,
      reason:
        "TENANT_ACCOUNT_NOT_LINKED",
    } as const;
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
    return {
      skipped: true,
      reason:
        "TENANT_PROFILE_NOT_FOUND",
    } as const;
  }

  const status =
    humanizeMaintenanceStatus(
      input.status,
    );

  const content =
    input.event ===
      "CREATED"
      ? {
          type:
            "MAINTENANCE_CREATED" as const,

          title:
            "Maintenance request received",

          message:
            `Your maintenance request "${input.title}" has been recorded with status ${status}.`,

          dedupeKey:
            `maintenance:${input.maintenanceId}:created`,
        }
      : {
          type:
            "MAINTENANCE_UPDATED" as const,

          title:
            "Maintenance request updated",

          message:
            `Your maintenance request "${input.title}" is now ${status}.`,

          dedupeKey:
            `maintenance:${input.maintenanceId}:status:${input.status}`,
        };

  const notification =
    await createNotification({
      organisationId:
        input.organisationId,

      recipientUserId:
        profile.id,

      actorUserId:
        input.actorUserId ??
        null,

      type:
        content.type,

      title:
        content.title,

      message:
        content.message,

      resourceType:
        "maintenance_request",

      resourceId:
        input.maintenanceId,

      metadata: {
        maintenanceId:
          input.maintenanceId,

        maintenanceStatus:
          input.status,
      },

      dedupeKey:
        content.dedupeKey,
    });

  if (!profile.email) {
    return {
      notificationId:
        notification.id,

      queued:
        false,

      reason:
        "TENANT_EMAIL_NOT_AVAILABLE",
    } as const;
  }

  const delivery =
    await queueDeliverySafely(
      notification.id,
      profile.email,
    );

  return {
    notificationId:
      notification.id,

    queued:
      delivery.queued,
  } as const;
}
