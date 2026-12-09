import assert from "node:assert/strict";
import {
  createServer,
  type Server,
} from "node:net";
import test from "node:test";

type CapturedMessage = {
  mailFrom: string | null;
  rcptTo: string | null;
  data: string;
};

function startTestSmtpServer() {
  const messages:
    CapturedMessage[] = [];

  const server =
    createServer((socket) => {
      socket.setEncoding(
        "utf8",
      );

      socket.write(
        "220 localhost RENTpilot SMTP test\r\n",
      );

      let buffer =
        "";

      let dataMode =
        false;

      let authContinuation =
        false;

      let mailFrom:
        string | null =
        null;

      let rcptTo:
        string | null =
        null;

      let messageData =
        "";

      socket.on(
        "data",
        (chunk) => {
          buffer += chunk;

          while (
            buffer.includes(
              "\r\n",
            )
          ) {
            const index =
              buffer.indexOf(
                "\r\n",
              );

            let line =
              buffer.slice(
                0,
                index,
              );

            buffer =
              buffer.slice(
                index + 2,
              );

            if (dataMode) {
              if (
                line === "."
              ) {
                messages.push({
                  mailFrom,
                  rcptTo,
                  data:
                    messageData,
                });

                dataMode =
                  false;

                messageData =
                  "";

                socket.write(
                  "250 2.0.0 queued\r\n",
                );

                continue;
              }

              if (
                line.startsWith(
                  "..",
                )
              ) {
                line =
                  line.slice(1);
              }

              messageData +=
                `${line}\r\n`;

              continue;
            }

            if (
              authContinuation
            ) {
              authContinuation =
                false;

              socket.write(
                "235 2.7.0 Authentication successful\r\n",
              );

              continue;
            }

            const upper =
              line.toUpperCase();

            if (
              upper.startsWith(
                "EHLO ",
              ) ||
              upper.startsWith(
                "HELO ",
              )
            ) {
              socket.write(
                [
                  "250-localhost",
                  "250-AUTH PLAIN",
                  "250 SIZE 10485760",
                  "",
                ].join(
                  "\r\n",
                ),
              );

              continue;
            }

            if (
              upper.startsWith(
                "AUTH PLAIN ",
              )
            ) {
              socket.write(
                "235 2.7.0 Authentication successful\r\n",
              );

              continue;
            }

            if (
              upper ===
              "AUTH PLAIN"
            ) {
              authContinuation =
                true;

              socket.write(
                "334 \r\n",
              );

              continue;
            }

            if (
              upper.startsWith(
                "MAIL FROM:",
              )
            ) {
              mailFrom =
                line.slice(
                  "MAIL FROM:".length,
                );

              socket.write(
                "250 2.1.0 OK\r\n",
              );

              continue;
            }

            if (
              upper.startsWith(
                "RCPT TO:",
              )
            ) {
              rcptTo =
                line.slice(
                  "RCPT TO:".length,
                );

              socket.write(
                "250 2.1.5 OK\r\n",
              );

              continue;
            }

            if (
              upper === "DATA"
            ) {
              dataMode =
                true;

              socket.write(
                "354 End data with <CR><LF>.<CR><LF>\r\n",
              );

              continue;
            }

            if (
              upper === "RSET"
            ) {
              mailFrom =
                null;

              rcptTo =
                null;

              messageData =
                "";

              socket.write(
                "250 2.0.0 OK\r\n",
              );

              continue;
            }

            if (
              upper === "NOOP"
            ) {
              socket.write(
                "250 2.0.0 OK\r\n",
              );

              continue;
            }

            if (
              upper === "QUIT"
            ) {
              socket.write(
                "221 2.0.0 Bye\r\n",
              );

              socket.end();

              continue;
            }

            socket.write(
              "250 2.0.0 OK\r\n",
            );
          }
        },
      );
    });

  return {
    server,
    messages,
  };
}

async function listen(
  server: Server,
) {
  await new Promise<void>(
    (
      resolve,
      reject,
    ) => {
      server.once(
        "error",
        reject,
      );

      server.listen(
        0,
        "127.0.0.1",
        () => {
          server.off(
            "error",
            reject,
          );

          resolve();
        },
      );
    },
  );

  const address =
    server.address();

  if (
    !address ||
    typeof address ===
      "string"
  ) {
    throw new Error(
      "SMTP test server did not expose a TCP port.",
    );
  }

  return address.port;
}

async function closeServer(
  server: Server,
) {
  await new Promise<void>(
    (resolve) => {
      server.close(
        () => resolve(),
      );
    },
  );
}

test(
  "sends an email through SMTP transport",
  async () => {
    const {
      server,
      messages,
    } =
      startTestSmtpServer();

    const port =
      await listen(
        server,
      );

    try {
      process.env
        .EMAIL_DELIVERY_MODE =
        "smtp";

      process.env
        .EMAIL_FROM_NAME =
        "RENTpilot Test";

      process.env
        .EMAIL_FROM_ADDRESS =
        "no-reply@example.com";

      process.env
        .SMTP_HOST =
        "127.0.0.1";

      process.env
        .SMTP_PORT =
        String(port);

      process.env
        .SMTP_SECURE =
        "false";

      process.env
        .SMTP_USER =
        "integration-user";

      process.env
        .SMTP_PASSWORD =
        "integration-password";

      const {
        sendEmail,
      } = await import(
        "../src/services/email.service.js"
      );

      const result =
        await sendEmail({
          to:
            "tenant@example.com",

          subject:
            "RENTpilot SMTP integration test",

          text:
            "SMTP integration text body.",

          html:
            "<p>SMTP integration HTML body.</p>",
        });

      assert.equal(
        result.provider,
        "smtp",
      );

      assert.ok(
        result.messageId,
      );

      assert.equal(
        messages.length,
        1,
      );

      const [
        message,
      ] = messages;

      assert.ok(
        message,
      );

      assert.match(
        message.mailFrom ??
          "",
        /no-reply@example\.com/i,
      );

      assert.match(
        message.rcptTo ??
          "",
        /tenant@example\.com/i,
      );

      assert.match(
        message.data,
        /Subject: RENTpilot SMTP integration test/i,
      );

      assert.match(
        message.data,
        /SMTP integration text body\./,
      );

      assert.match(
        message.data,
        /SMTP integration HTML body\./,
      );
    } finally {
      await closeServer(
        server,
      );
    }
  },
);
