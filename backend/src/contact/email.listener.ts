import { ImapFlow } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import { processInboundEmailService } from "./contact.service.js";

let client: ImapFlow | null = null;
let reconnectTimer: NodeJS.Timeout | null = null;
let stopping = false;

const extractAddresses = (value: any): string[] => {
  if (!value) return [];
  const raw = String(value).trim();
  if (!raw) return [];
  return raw
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.startsWith("<") && s.endsWith(">"));
};

const handleParsed = async (parsed: ParsedMail) => {
  const fromEmail = parsed.from?.value?.[0]?.address?.toLowerCase() || "";
  const toEmail = Array.isArray(parsed.to)
    ? parsed.to[0]?.value?.[0]?.address || ""
    : parsed.to?.value?.[0]?.address || "";

  if (!fromEmail) return;

  const selfEmail = (process.env.EMAIL_USER || "").toLowerCase();
  if (selfEmail && fromEmail === selfEmail) return;

  const inReplyToHeader = parsed.headers.get("in-reply-to");
  const referencesHeader = parsed.headers.get("references");

  const inReplyTo = inReplyToHeader ? String(inReplyToHeader).trim() : undefined;
  const references = referencesHeader ? extractAddresses(referencesHeader) : [];

  let body = parsed.text || "";
  if (!body && parsed.html) {
    body = String(parsed.html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }

  await processInboundEmailService({
    fromAddress: fromEmail,
    toAddress: toEmail || selfEmail,
    subject: parsed.subject || "",
    body,
    inReplyTo,
    references,
  });
};

const startClient = async () => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
    console.warn("IMAP listener skipped: EMAIL_USER / EMAIL_PASSWORD not set");
    return;
  }

  const newClient = new ImapFlow({
    host: process.env.IMAP_HOST || "imap.gmail.com",
    port: Number(process.env.IMAP_PORT || 993),
    secure: true,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
    logger: false,
  });

  client = newClient;

  newClient.on("error", (err) => {
    console.error("IMAP client error:", err.message);
  });

  newClient.on("close", () => {
    if (!stopping) {
      console.warn("IMAP connection closed. Reconnecting...");
      scheduleReconnect();
    }
  });

  await newClient.connect();
  const lock = await newClient.getMailboxLock("INBOX");

  try {
    newClient.on("exists", async () => {
      try {
        const searchResult = await newClient.search({ seen: false });
        if (!searchResult || searchResult.length === 0) return;

        for await (const message of newClient.fetch(searchResult, {
          source: true,
          envelope: true,
          uid: true,
        })) {
          if (!message.source) continue;
          try {
            const parsed = await simpleParser(message.source);
            await handleParsed(parsed);
            if (message.uid) {
              await newClient.messageFlagsAdd({ uid: String(message.uid) }, ["\\Seen"], {
                uid: true,
              });
            }
          } catch (err: any) {
            console.error("Failed to process inbound email:", err.message);
          }
        }
      } catch (err: any) {
        console.error("IMAP fetch error:", err.message);
      }
    });

    await newClient.idle();
  } finally {
    lock.release();
  }
};

const scheduleReconnect = () => {
  if (stopping) return;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    try {
      await startClient();
    } catch (err: any) {
      console.error("IMAP reconnect failed:", err.message);
      scheduleReconnect();
    }
  }, 5000);
};

export const startEmailListener = async () => {
  stopping = false;
  try {
    await startClient();
    console.log("IMAP email listener started");
  } catch (err: any) {
    console.error("Failed to start IMAP listener:", err.message);
    scheduleReconnect();
  }
};

export const stopEmailListener = async () => {
  stopping = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (client) {
    try {
      await client.logout();
    } catch {}
    client = null;
  }
};