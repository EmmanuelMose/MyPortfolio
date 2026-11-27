import nodemailer from "nodemailer";

export const sendEmail = async (
  email: string,
  subject: string,
  message: string,
  html?: string
): Promise<boolean> => {
  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      console.error(" EMAIL_USER / EMAIL_PASSWORD not configured");
      if (process.env.NODE_ENV === "development") {
        console.log(`[DEV] Email to ${email}: ${subject}`);
        return true;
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

    const info = await transporter.sendMail({
      from: `"Emmanuel Guru Portfolio" <${process.env.EMAIL_USER}>`,
      to: email,
      subject,
      text: message,
      html: html || message,
    });

    if (!info.accepted || info.accepted.length === 0) {
      throw new Error("SMTP server rejected the email recipient");
    }

    console.log(` Email sent to ${email}: ${subject}`);
    return true;
  } catch (error: any) {
    console.error(` Failed to send email to ${email}:`, error.message);
    throw new Error(`Failed to send email: ${error.message}`);
  }
};