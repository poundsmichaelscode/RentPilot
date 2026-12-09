import { z } from "zod";

const optionalTrimmedString =
  z.preprocess(
    (value) => {
      if (
        typeof value === "string" &&
        value.trim() === ""
      ) {
        return undefined;
      }

      return value;
    },
    z
      .string()
      .trim()
      .min(1)
      .optional(),
  );

const optionalEmail =
  z.preprocess(
    (value) => {
      if (
        typeof value === "string" &&
        value.trim() === ""
      ) {
        return undefined;
      }

      return value;
    },
    z
      .string()
      .trim()
      .email()
      .optional(),
  );

const optionalSecret =
  z.preprocess(
    (value) => {
      if (
        value === ""
      ) {
        return undefined;
      }

      return value;
    },
    z
      .string()
      .min(1)
      .optional(),
  );

export const emailConfigSchema =
  z
    .object({
      EMAIL_DELIVERY_MODE: z
        .enum([
          "console",
          "smtp",
        ])
        .default("console"),

      EMAIL_FROM_NAME: z
        .string()
        .trim()
        .min(1)
        .default("RENTpilot"),

      EMAIL_FROM_ADDRESS:
        optionalEmail,

      SMTP_HOST:
        optionalTrimmedString,

      SMTP_PORT: z.coerce
        .number()
        .int()
        .min(1)
        .max(65535)
        .default(587),

      SMTP_SECURE: z
        .enum([
          "true",
          "false",
        ])
        .default("false")
        .transform(
          (value) =>
            value === "true",
        ),

      SMTP_USER:
        optionalTrimmedString,

      SMTP_PASSWORD:
        optionalSecret,
    })
    .superRefine(
      (
        value,
        ctx,
      ) => {
        if (
          value.EMAIL_DELIVERY_MODE !==
          "smtp"
        ) {
          return;
        }

        const requiredFields = [
          [
            "SMTP_HOST",
            value.SMTP_HOST,
          ],
          [
            "SMTP_USER",
            value.SMTP_USER,
          ],
          [
            "SMTP_PASSWORD",
            value.SMTP_PASSWORD,
          ],
          [
            "EMAIL_FROM_ADDRESS",
            value.EMAIL_FROM_ADDRESS,
          ],
        ] as const;

        for (
          const [
            field,
            fieldValue,
          ] of requiredFields
        ) {
          if (!fieldValue) {
            ctx.addIssue({
              code:
                z.ZodIssueCode
                  .custom,
              path: [field],
              message:
                `${field} is required when EMAIL_DELIVERY_MODE=smtp.`,
            });
          }
        }
      },
    );
