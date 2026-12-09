export const LEASE_EXPIRY_THRESHOLDS =
  [
    30,
    14,
    7,
    1,
    0,
  ] as const;

const DAY_MS =
  24 * 60 * 60 * 1000;

function utcDateValue(
  value: string,
) {
  const match =
    /^\d{4}-\d{2}-\d{2}$/.test(
      value,
    );

  if (!match) {
    throw new Error(
      `Invalid date-only value: ${value}`,
    );
  }

  return new Date(
    `${value}T00:00:00.000Z`,
  );
}

export function dateOnly(
  value: Date,
) {
  return value
    .toISOString()
    .slice(0, 10);
}

export function addDays(
  date: string,
  days: number,
) {
  const value =
    utcDateValue(
      date,
    );

  value.setUTCDate(
    value.getUTCDate() +
      days,
  );

  return dateOnly(
    value,
  );
}

export function daysUntilLeaseExpiry(
  endDate: string,
  referenceDate: string,
) {
  const end =
    utcDateValue(
      endDate,
    );

  const reference =
    utcDateValue(
      referenceDate,
    );

  return Math.round(
    (
      end.getTime() -
      reference.getTime()
    ) /
      DAY_MS,
  );
}

export function leaseExpiryThreshold(
  daysRemaining: number,
) {
  return LEASE_EXPIRY_THRESHOLDS.find(
    (value) =>
      value === daysRemaining,
  ) ?? null;
}

export function leaseExpiryContent(
  input: {
    tenantName: string;
    endDate: string;
    daysRemaining: number;
  },
) {
  const formattedDate =
    utcDateValue(
      input.endDate,
    ).toLocaleDateString(
      "en",
      {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      },
    );

  if (
    input.daysRemaining === 0
  ) {
    return {
      title:
        "Your lease expires today",

      message:
        `Hello ${input.tenantName}, your lease expires today (${formattedDate}). Please review your lease details in RENTpilot.`,
    };
  }

  if (
    input.daysRemaining === 1
  ) {
    return {
      title:
        "Your lease expires tomorrow",

      message:
        `Hello ${input.tenantName}, your lease expires tomorrow (${formattedDate}). Please review your lease details in RENTpilot.`,
    };
  }

  return {
    title:
      `Your lease expires in ${input.daysRemaining} days`,

    message:
      `Hello ${input.tenantName}, your lease will expire on ${formattedDate}, in ${input.daysRemaining} days. Please review your lease details in RENTpilot.`,
  };
}
