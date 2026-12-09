export type NotificationEmailInput = {
  type: string;
  title: string;
  message: string;

  metadata?: Record<
    string,
    unknown
  > | null;
};

export type NotificationEmail = {
  subject: string;
  text: string;
  html: string;
};

function escapeHtml(
  value: string,
) {
  return value
    .replaceAll(
      "&",
      "&amp;",
    )
    .replaceAll(
      "<",
      "&lt;",
    )
    .replaceAll(
      ">",
      "&gt;",
    )
    .replaceAll(
      '"',
      "&quot;",
    )
    .replaceAll(
      "'",
      "&#039;",
    );
}

function actionForType(
  type: string,
) {
  switch (type) {
    case "RENT_DUE_SOON":
    case "RENT_DUE_TODAY":
    case "RENT_OVERDUE":
    case "PAYMENT_RECORDED":
    case "PAYMENT_RECEIPT":
      return {
        label:
          "View rent account",

        path:
          "/tenant/payments",
      };

    case "LEASE_EXPIRING":
      return {
        label:
          "View lease",

        path:
          "/tenant/lease",
      };

    case "DOCUMENT_SHARED":
      return {
        label:
          "View documents",

        path:
          "/tenant/documents",
      };

    case "MAINTENANCE_CREATED":
    case "MAINTENANCE_UPDATED":
      return {
        label:
          "View notifications",

        path:
          "/notifications",
      };

    default:
      return null;
  }
}

function appUrl() {
  return (
    process.env.CLIENT_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000"
  ).replace(
    /\/+$/,
    "",
  );
}

export function renderNotificationEmail(
  input: NotificationEmailInput,
): NotificationEmail {
  const action =
    actionForType(
      input.type,
    );

  const safeTitle =
    escapeHtml(
      input.title,
    );

  const safeMessage =
    escapeHtml(
      input.message,
    );

  const actionUrl =
    action
      ? `${appUrl()}${action.path}`
      : null;

  const actionHtml =
    action &&
    actionUrl
      ? `
        <table
          role="presentation"
          cellspacing="0"
          cellpadding="0"
          border="0"
          style="margin-top:28px"
        >
          <tr>
            <td
              style="
                border-radius:8px;
                background:#123a30;
              "
            >
              <a
                href="${escapeHtml(
                  actionUrl,
                )}"
                style="
                  display:inline-block;
                  padding:13px 20px;
                  color:#ffffff;
                  font-family:Arial,Helvetica,sans-serif;
                  font-size:14px;
                  font-weight:700;
                  text-decoration:none;
                "
              >
                ${escapeHtml(
                  action.label,
                )}
              </a>
            </td>
          </tr>
        </table>
      `
      : "";

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta
      charset="utf-8"
    />
    <meta
      name="viewport"
      content="width=device-width,initial-scale=1"
    />

    <title>
      ${safeTitle}
    </title>
  </head>

  <body
    style="
      margin:0;
      padding:0;
      background:#f5f7f5;
    "
  >
    <table
      role="presentation"
      width="100%"
      cellspacing="0"
      cellpadding="0"
      border="0"
      style="
        width:100%;
        background:#f5f7f5;
      "
    >
      <tr>
        <td
          align="center"
          style="
            padding:36px 16px;
          "
        >
          <table
            role="presentation"
            width="100%"
            cellspacing="0"
            cellpadding="0"
            border="0"
            style="
              width:100%;
              max-width:600px;
              overflow:hidden;
              background:#ffffff;
              border:1px solid #dfe6e2;
              border-radius:14px;
            "
          >
            <tr>
              <td
                style="
                  padding:24px 30px;
                  background:#102f2a;
                  color:#ffffff;
                  font-family:Georgia,serif;
                  font-size:22px;
                  font-weight:700;
                "
              >
                RENTpilot
              </td>
            </tr>

            <tr>
              <td
                style="
                  padding:34px 30px 38px;
                "
              >
                <div
                  style="
                    margin-bottom:10px;
                    color:#55766b;
                    font-family:Arial,Helvetica,sans-serif;
                    font-size:10px;
                    font-weight:700;
                    letter-spacing:1.5px;
                  "
                >
                  RENTAL MANAGEMENT
                </div>

                <h1
                  style="
                    margin:0 0 18px;
                    color:#172a24;
                    font-family:Georgia,serif;
                    font-size:30px;
                    font-weight:500;
                    line-height:1.2;
                  "
                >
                  ${safeTitle}
                </h1>

                <p
                  style="
                    margin:0;
                    color:#5e7069;
                    font-family:Arial,Helvetica,sans-serif;
                    font-size:15px;
                    line-height:1.7;
                  "
                >
                  ${safeMessage}
                </p>

                ${actionHtml}
              </td>
            </tr>

            <tr>
              <td
                style="
                  padding:20px 30px;
                  border-top:1px solid #e8ece9;
                  color:#84918c;
                  font-family:Arial,Helvetica,sans-serif;
                  font-size:11px;
                  line-height:1.6;
                "
              >
                This is an automated message from RENTpilot.
                Please sign in to your account for the latest
                information.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    subject:
      input.title,

    text:
      input.message,

    html,
  };
}
