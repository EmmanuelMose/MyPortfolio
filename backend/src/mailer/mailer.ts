
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

export type SendEmailOptions = {
  inReplyTo?: string;
  references?: string;
  replyTo?: string;
};

export type SendEmailResult = {
  messageId: string;
  accepted: string[];
};

const generateMessageId = (): string => {
  const domain =
    (process.env.EMAIL_USER || "portfolio.local").split("@")[1] ||
    "portfolio.local";

  return `${Date.now()}-${Math.random().toString(36).slice(2)}@${domain}`;
};

const createTransporter = (): Transporter => {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASSWORD;

  if (!user || !pass) {
    throw new Error("EMAIL_USER or EMAIL_PASSWORD is missing.");
  }

  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 565,
    secure: true,
    auth: {
      user,
      pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    dnsTimeout: 10000,
  });
};

export const testEmailConnection = async (): Promise<boolean> => {
  let transporter: Transporter | undefined;

  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      throw new Error("SMTP configuration is missing.");
    }

    transporter = createTransporter();

    await transporter.verify();

    console.log("SMTP connection verified successfully.");

    return true;
  } catch (error: any) {
    console.error("SMTP connection verification failed:", {
      message: error.message,
      code: error.code,
      command: error.command,
      response: error.response,
    });

    return false;
  } finally {
    transporter?.close();
  }
};

export const sendEmail = async (
  email: string,
  subject: string,
  message: string,
  html?: string,
  options?: SendEmailOptions
): Promise<SendEmailResult> => {
  let transporter: Transporter | undefined;

  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      if (process.env.NODE_ENV === "development") {
        console.log(`[DEV] Email to ${email}: ${subject}`);

        const devId = generateMessageId();

        return {
          messageId: `<${devId}>`,
          accepted: [email],
        };
      }

      throw new Error("Email service is not configured.");
    }

    transporter = createTransporter();

    const messageId = generateMessageId();

    console.log(`Attempting to send email to ${email}...`);

    const info = await transporter.sendMail({
      from: `"Emmanuel Guru Portfolio" <${process.env.EMAIL_USER}>`,
      to: email,
      replyTo: options?.replyTo,
      subject,
      text: message,
      html: html || message,
      messageId,
      inReplyTo: options?.inReplyTo,
      references: options?.references,
    });

    if (!info.accepted || info.accepted.length === 0) {
      throw new Error("SMTP server rejected the email recipient.");
    }

    console.log("Email successfully sent:", {
      recipient: email,
      subject,
      messageId,
      accepted: info.accepted,
    });

    return {
      messageId: `<${messageId}>`,
      accepted: info.accepted.map((recipient: string) => String(recipient)),
    };
  } catch (error: any) {
    console.error("EMAIL SENDING ERROR:", {
      message: error.message,
      code: error.code,
      command: error.command,
      response: error.response,
      responseCode: error.responseCode,
    });

    throw new Error(`Failed to send email: ${error.message}`);
  } finally {
    transporter?.close();
  }
};
