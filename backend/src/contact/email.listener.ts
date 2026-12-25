import { ImapFlow } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import { processInboundEmailService } from "./contact.service.js";

let client: ImapFlow | null = null;
let reconnectTimer: NodeJS.Timeout | null = null;
let sentPollTimer: NodeJS.Timeout | null = null;
let stopping = false;

const INBOX = "INBOX";
const SENT_MAILBOX = "[Gmail]/Sent Mail";
const SENT_POLL_MS = 15000;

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
  const isFromSelf = selfEmail && fromEmail === selfEmail;
  const isToSelf = selfEmail && toEmail.toLowerCase() === selfEmail;

  if (isFromSelf && isToSelf) return;

  const inReplyToHeader = parsed.headers.get("in-reply-to");
  const referencesHeader = parsed.headers.get("references");
  const messageIdHeader = parsed.headers.get("message-id");

  const inReplyTo = inReplyToHeader ? String(inReplyToHeader).trim() : undefined;
  const references = referencesHeader ? extractAddresses(referencesHeader) : [];
  const messageId = messageIdHeader ? String(messageIdHeader).trim() : undefined;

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
    messageId,
  });
};

const fetchUnseenFromMailbox = async (mailbox: string): Promise<number> => {
  if (!client) return 0;

  let processed = 0;
  const lock = await client.getMailboxLock(mailbox);
  try {
    const searchResult = await client.search({ seen: false });
    if (!searchResult || searchResult.length === 0) return 0;

    for await (const message of client.fetch(searchResult, {
      source: true,
      envelope: true,
      uid: true,
    })) {
      if (!message.source) continue;
      try {
        const parsed = await simpleParser(message.source);
        await handleParsed(parsed);
        if (message.uid) {
          await client.messageFlagsAdd({ uid: String(message.uid) }, ["\\Seen"], {
            uid: true,
          });
        }
        processed += 1;
      } catch (err: any) {
        console.error(`Failed to process email in ${mailbox}:`, err.message);
      }
    }
  } finally {
    lock.release();
  }
  return processed;
};

const pollSentMail = async () => {
  if (stopping || !client) return;
  try {
    await fetchUnseenFromMailbox(SENT_MAILBOX);
  } catch (err: any) {
    console.warn("Sent Mail poll failed:", err.message);
  }
};

const startSentPolling = () => {
  if (sentPollTimer) clearInterval(sentPollTimer);
  sentPollTimer = setInterval(pollSentMail, SENT_POLL_MS);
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

  const mailboxes = await newClient.list();
  const sentBox = mailboxes.find((m) =>
    /sent/i.test(m.path || m.name || "")
  );
  const actualSentPath = sentBox?.path || SENT_MAILBOX;
  console.log(`IMAP watching INBOX and Sent mailbox: ${actualSentPath}`);

  try {
    await fetchUnseenFromMailbox(actualSentPath);
  } catch (err: any) {
    console.warn(`Initial sweep failed for ${actualSentPath}:`, err.message);
  }

  newClient.on("exists", async () => {
    try {
      await fetchUnseenFromMailbox(INBOX);
    } catch (err: any) {
      console.error("INBOX exists handler error:", err.message);
    }
  });

  if (sentPollTimer) clearInterval(sentPollTimer);
  sentPollTimer = setInterval(async () => {
    if (stopping || !client) return;
    try {
      await fetchUnseenFromMailbox(actualSentPath);
    } catch (err: any) {
      console.warn(`Sent Mail poll failed for ${actualSentPath}:`, err.message);
    }
  }, SENT_POLL_MS);

  const idleLock = await newClient.getMailboxLock(INBOX);
  try {
    await newClient.idle();
  } finally {
    idleLock.release();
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
  if (sentPollTimer) {
    clearInterval(sentPollTimer);
    sentPollTimer = null;
  }
  if (client) {
    try {
      await client.logout();
    } catch {}
    client = null;
  }
};