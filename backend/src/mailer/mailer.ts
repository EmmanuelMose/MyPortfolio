import nodemailer from "nodemailer";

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
    (process.env.EMAIL_USER || "portfolio.local").split("@")[1] || "portfolio.local";
  return `${Date.now()}-${Math.random().toString(36).slice(2)}@${domain}`;
};

export const sendEmail = async (
  email: string,
  subject: string,
  message: string,
  html?: string,
  options?: SendEmailOptions
): Promise<SendEmailResult> => {
  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      console.error("EMAIL_USER / EMAIL_PASSWORD not configured");
      if (process.env.NODE_ENV === "development") {
        console.log(`[DEV] Email to ${email}: ${subject}`);
        const devId = generateMessageId();
        return { messageId: `<${devId}>`, accepted: [email] };
      }
      throw new Error("Email service is not configured. Please contact support.");
    }

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
    });

    const messageId = generateMessageId();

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
      throw new Error("SMTP server rejected the email recipient");
    }

    console.log(`Email sent to ${email}: ${subject} (id=${messageId})`);
    return {
      messageId: `<${messageId}>`,
      accepted: info.accepted.map((a) => String(a)),
    };
  } catch (error: any) {
    console.error(`Failed to send email to ${email}:`, error.message);
    throw new Error(`Failed to send email: ${error.message}`);
  }
};