export function humanizePaymentMethod(
  value: string,
) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(
      /\b\w/g,
      (letter) =>
        letter.toUpperCase(),
    );
}

export function formatPaymentAmount(
  value: number | string,
) {
  const amount =
    Number(value);

  if (!Number.isFinite(amount)) {
    throw new Error(
      "Invalid payment amount.",
    );
  }

  return amount.toLocaleString(
    "en-NG",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  );
}

export function paymentRecordedContent(
  input: {
    amount: number | string;
    paymentDate: string;
    paymentMethod: string;
  },
) {
  const amount =
    formatPaymentAmount(
      input.amount,
    );

  const method =
    humanizePaymentMethod(
      input.paymentMethod,
    );

  return {
    title:
      "Rent payment recorded",

    message:
      `A rent payment of ${amount} was recorded on ${input.paymentDate} via ${method}.`,
  };
}

export function paymentReceiptContent(
  input: {
    amount: number | string;
    receiptNumber: string;
  },
) {
  const amount =
    formatPaymentAmount(
      input.amount,
    );

  return {
    title:
      "Your payment receipt is ready",

    message:
      `Receipt ${input.receiptNumber} is ready for your rent payment of ${amount}.`,
  };
}
