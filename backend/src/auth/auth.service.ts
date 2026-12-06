import db from "../Drizzle/db.js";
import { admins, registeredAdmins, activityLogs } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { authenticator } from "otplib";
import { sendEmail } from "../mailer/mailer.js";

const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "30m";
const TOTP_ISSUER = "Portfolio Admin";

const isSuperAdminEmail = (email: string) =>
  !!process.env.SUPER_ADMIN_EMAIL &&
  email.trim().toLowerCase() === process.env.SUPER_ADMIN_EMAIL.toLowerCase();

const logActivity = async (
  userType: string,
  userIdentifier: string,
  actionType: string,
  actionDetails: string,
  ipAddress: string
) => {
  try {
    await db.insert(activityLogs).values({
      userType,
      userIdentifier,
      actionType,
      actionDetails,
      ipAddress,
    });
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
};

const emailShell = (title: string, subtitle: string, bodyHtml: string) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
</head>
<body style="margin:0;padding:0;background-color:#eef2f6;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f6;padding:48px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 12px 48px rgba(15,23,42,0.10),0 2px 8px rgba(15,23,42,0.04);">
          <tr>
            <td style="background:linear-gradient(135deg,#0f9d58 0%,#42e642 55%,#8ef58e 100%);padding:44px 40px 38px;text-align:center;position:relative;">
              <div style="display:inline-block;padding:8px 16px;background:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.35);border-radius:999px;margin-bottom:18px;">
                <span style="color:#0a2e0a;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">Emmanuel Guru Portfolio</span>
              </div>
              <h1 style="margin:0;color:#0a2e0a;font-size:26px;font-weight:800;letter-spacing:-0.5px;line-height:1.25;">${title}</h1>
              <p style="margin:10px 0 0;color:#14532d;font-size:14px;font-weight:500;line-height:1.55;">${subtitle}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 40px 32px;color:#1f2937;font-size:15px;line-height:1.75;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:28px 40px;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0;color:#0f9d58;font-size:13px;font-weight:700;letter-spacing:0.3px;">Emmanuel Guru Portfolio Admin</p>
              <p style="margin:8px 0 0;color:#64748b;font-size:12px;line-height:1.55;">Automated security &amp; account notification</p>
              <p style="margin:6px 0 0;color:#94a3b8;font-size:11px;line-height:1.55;">Please do not reply directly to this message.</p>
              <div style="margin:18px auto 0;max-width:280px;border-top:1px dashed #cbd5e1;"></div>
              <p style="margin:14px 0 0;color:#94a3b8;font-size:11px;line-height:1.55;">© ${new Date().getFullYear()} Emmanuel Guru Portfolio<br/>All rights reserved.</p>
            </td>
          </tr>
        </table>
        <p style="margin:24px 0 0;color:#94a3b8;font-size:11px;letter-spacing:0.3px;">This email was sent because of activity on your admin account.</p>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const infoCard = (content: string, accent: string = "#0f9d58") => `
  <div style="background:linear-gradient(180deg,#f8fafc 0%,#f1f5f9 100%);border-left:4px solid ${accent};border-radius:12px;padding:20px 24px;margin:22px 0;box-shadow:0 2px 8px rgba(15,23,42,0.04);">
    ${content}
  </div>
`;

const codeBox = (code: string) => `
  <div style="background:linear-gradient(135deg,#f0f4ff 0%,#e0e7ff 100%);border:2px dashed #4285f4;border-radius:16px;padding:32px 24px;text-align:center;margin:28px 0;box-shadow:0 4px 20px rgba(66,133,244,0.15);">
    <div style="display:inline-block;padding:5px 14px;background:#ffffff;border-radius:999px;margin-bottom:16px;">
      <span style="color:#1a73e8;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Verification Code</span>
    </div>
    <div style="font-size:44px;letter-spacing:14px;font-weight:800;color:#1a73e8;font-family:'Courier New',monospace;margin:0;text-indent:14px;">${code}</div>
    <p style="margin:16px 0 0;color:#5f6368;font-size:12px;font-weight:500;">This code expires in <strong style="color:#1a73e8;">15 minutes</strong></p>
  </div>
`;

const otpCodeBox = (code: string, label: string) => `
  <div style="background:linear-gradient(135deg,#ecfdf5 0%,#d1fae5 100%);border:2px dashed #10b981;border-radius:16px;padding:32px 24px;text-align:center;margin:28px 0;box-shadow:0 4px 20px rgba(16,185,129,0.15);">
    <div style="display:inline-block;padding:5px 14px;background:#ffffff;border-radius:999px;margin-bottom:16px;">
      <span style="color:#047857;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">${label}</span>
    </div>
    <div style="font-size:44px;letter-spacing:14px;font-weight:800;color:#047857;font-family:'Courier New',monospace;margin:0;text-indent:14px;">${code}</div>
    <p style="margin:16px 0 0;color:#065f46;font-size:12px;font-weight:500;">This code expires in <strong style="color:#047857;">5 minutes</strong></p>
  </div>
`;

const actionButton = (href: string, label: string) => `
  <div style="text-align:center;margin:32px 0;">
    <a href="${href}" style="display:inline-block;padding:15px 40px;background:linear-gradient(135deg,#0f9d58 0%,#42e642 100%);color:#ffffff;font-weight:700;font-size:15px;text-decoration:none;border-radius:12px;box-shadow:0 6px 20px rgba(15,157,88,0.35);letter-spacing:0.3px;">${label}</a>
  </div>
`;

const detailsTable = (rows: Record<string, any>) => {
  const body = Object.entries(rows)
    .map(
      ([k, v]) =>
        `<tr>
          <td style="padding:14px 18px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;width:40%;vertical-align:top;">${k}</td>
          <td style="padding:14px 18px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;vertical-align:top;word-break:break-word;">${v ?? "N/A"}</td>
        </tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:#f8fafc;border-radius:14px;overflow:hidden;margin:22px 0;border:1px solid #e5e7eb;box-shadow:0 2px 8px rgba(15,23,42,0.04);"><tbody>${body}</tbody></table>`;
};

const superAdminName = () => {
  const first = process.env.SUPER_ADMIN_FIRST_NAME || "Super";
  const last = process.env.SUPER_ADMIN_LAST_NAME || "Admin";
  return `${first} ${last}`;
};

const notifySuperAdmin = async (
  subject: string,
  description: string,
  details: Record<string, any>
) => {
  const to = process.env.SUPER_ADMIN_EMAIL;
  if (!to) return;
  const html = emailShell(
    "Super Admin Notification",
    subject,
    `
      <p style="margin:0 0 18px;">Hello <strong style="color:#0f9d58;">${superAdminName()}</strong>,</p>
      <p style="margin:0 0 20px;color:#475569;">${description}</p>
      ${detailsTable(details)}
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 18px;margin:24px 0 0;">
        <p style="margin:0;color:#92400e;font-size:12px;line-height:1.6;"><strong>Note:</strong> This is an automated notification. No action is required unless the activity looks unfamiliar.</p>
      </div>
      <p style="margin:20px 0 0;color:#94a3b8;font-size:12px;">Sent from the Portfolio Admin System.</p>
    `
  );
  try {
    await sendEmail(to, `[Super Admin] ${subject} — Portfolio`, description, html);
  } catch (e: any) {
    console.error(`Super admin notification failed: ${e.message}`);
  }
};

const getBackupCodes = (): string[] =>
  (process.env.SUPER_ADMIN_BACKUP_CODES || "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);

const issueFullSuperAdminToken = (email: string): string =>
  jwt.sign(
    { id: 0, email, role: "super_admin", totpVerified: true },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN as any }
  );

const issuePendingSuperAdminToken = (email: string): string =>
  jwt.sign(
    { id: 0, email, role: "super_admin", purpose: "totp_pending" },
    JWT_SECRET,
    { expiresIn: "5m" as any }
  );

const superAdminUserObject = (email: string) => ({
  id: 0,
  email,
  firstName: process.env.SUPER_ADMIN_FIRST_NAME || "Super",
  middleName: process.env.SUPER_ADMIN_MIDDLE_NAME || null,
  lastName: process.env.SUPER_ADMIN_LAST_NAME || "Admin",
  phoneNumber: process.env.SUPER_ADMIN_PHONE_NUMBER || "",
  role: "super_admin" as const,
  canApproveDownloads: true,
  isActive: true,
});

export const registerService = async (data: {
  email: string;
  password: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  phoneNumber: string;
  ipAddress: string;
}) => {
  const { email, password, firstName, middleName, lastName, phoneNumber, ipAddress } = data;
  const normalizedEmail = email.trim().toLowerCase();

  if (isSuperAdminEmail(normalizedEmail)) {
    throw new Error(
      "This email is reserved for the Super Admin and cannot be registered as a regular admin."
    );
  }

  const authorizedEmail = await db.query.admins.findFirst({
    where: eq(admins.email, normalizedEmail),
  });

  if (!authorizedEmail) {
    throw new Error("This email is not authorized to register as an admin.");
  }

  const existingAdmin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.email, normalizedEmail),
  });

  if (existingAdmin) throw new Error("An account with this email already exists.");

  const passwordHash = await bcrypt.hash(password, 10);
  const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
  const verificationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

  const [newAdmin] = await db
    .insert(registeredAdmins)
    .values({
      adminEmailId: authorizedEmail.id,
      email: normalizedEmail,
      passwordHash,
      firstName,
      middleName: middleName || null,
      lastName,
      phoneNumber,
      role: "admin",
      isActive: true,
      resetCode: verificationCode,
      resetCodeExpiresAt: verificationExpiresAt,
      isCodeVerified: false,
    })
    .returning();

  const html = emailShell(
    "Verify Your Admin Account",
    "One step away from joining the team",
    `
      <p style="margin:0 0 18px;">Hi <strong style="color:#0f9d58;">${firstName}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Welcome aboard. Please verify your email address to activate your admin account and start managing the portfolio.</p>
      ${codeBox(verificationCode)}
      ${infoCard(`<p style="margin:0 0 8px;color:#1f2937;font-size:14px;font-weight:700;">What happens next:</p><ul style="margin:8px 0 0;padding-left:20px;color:#64748b;font-size:13px;line-height:1.8;"><li>Enter the code above on the verification screen</li><li>Your account becomes active immediately</li><li>You can then sign in to the admin dashboard</li></ul>`)}
      ${infoCard(`<p style="margin:0;color:#92400e;font-size:13px;line-height:1.65;"><strong>Security tip:</strong> Never share this code with anyone. Our team will never ask for it.</p>`, "#f59e0b")}
      <p style="margin:22px 0 0;color:#94a3b8;font-size:12px;line-height:1.6;">If you didn't request this account, you can safely ignore this email — the code will expire automatically.</p>
    `
  );

  try {
    await sendEmail(
      normalizedEmail,
      "Verify Your Admin Account — Portfolio",
      `Your verification code is: ${verificationCode}`,
      html
    );
  } catch (emailError: any) {
    await db.delete(registeredAdmins).where(eq(registeredAdmins.id, newAdmin.id));
    throw new Error(
      `Registration failed because verification email could not be sent: ${emailError.message}`
    );
  }

  await notifySuperAdmin(
    "New Admin Registration",
    "A new administrator has registered and is pending email verification.",
    {
      Email: normalizedEmail,
      Name: `${firstName} ${lastName}`,
      Phone: phoneNumber,
      Status: "Pending Verification",
      "Registered At": new Date().toLocaleString(),
    }
  );

  await logActivity(
    "admin",
    normalizedEmail,
    "REGISTER",
    `New admin registered: ${firstName} ${lastName}`,
    ipAddress
  );

  return { id: newAdmin.id, email: newAdmin.email, requiresVerification: true };
};

export const verifyAccountService = async (email: string, code: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSuperAdminEmail(normalizedEmail)) {
    throw new Error("The Super Admin account does not require email verification.");
  }

  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.email, normalizedEmail),
  });

  if (!admin) throw new Error("Admin not found");
  if (admin.isCodeVerified) throw new Error("Account is already verified");
  if (!admin.resetCode || admin.resetCode !== code) throw new Error("Invalid verification code");
  if (admin.resetCodeExpiresAt && new Date() > admin.resetCodeExpiresAt) {
    throw new Error("Verification code has expired. Please request a new one.");
  }

  await db
    .update(registeredAdmins)
    .set({ isCodeVerified: true, resetCode: null, resetCodeExpiresAt: null })
    .where(eq(registeredAdmins.id, admin.id));

  const loginLink = `${process.env.ADMIN_FRONTEND_URL}/login`;

  const html = emailShell(
    "Welcome to the Admin Panel",
    "Your account is now active",
    `
      <p style="margin:0 0 18px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Great news — your email has been <strong style="color:#0f9d58;">successfully verified</strong>. Your admin account is now active and ready to use.</p>
      ${infoCard(`<p style="margin:0 0 10px;color:#1f2937;font-size:14px;font-weight:700;">What you can do now:</p><ul style="margin:8px 0 0;padding-left:20px;color:#64748b;font-size:13px;line-height:1.9;"><li>Manage portfolio content (projects, education, experience)</li><li>Review and approve download requests</li><li>Update your profile settings</li><li>Access your admin dashboard anytime</li></ul>`)}
      ${actionButton(loginLink, "Sign In to Dashboard")}
      <p style="margin:16px 0 0;color:#94a3b8;font-size:12px;text-align:center;line-height:1.6;">Or copy this link: <a href="${loginLink}" style="color:#4285f4;word-break:break-all;">${loginLink}</a></p>
      <p style="margin:22px 0 0;color:#94a3b8;font-size:12px;line-height:1.6;">If you did not create this account, please contact the Super Admin immediately.</p>
    `
  );

  try {
    await sendEmail(
      admin.email,
      "Welcome to the Admin Panel — Portfolio",
      "Your account has been verified. You can now sign in.",
      html
    );
  } catch (emailError: any) {
    console.error("Welcome email failed:", emailError.message);
  }

  await notifySuperAdmin(
    "New Admin Member Verified",
    "A new administrator has completed verification and joined the team.",
    {
      Email: admin.email,
      Name: `${admin.firstName} ${admin.lastName}`,
      Phone: admin.phoneNumber,
      Role: admin.role,
      Status: "Active and Verified",
      "Verified At": new Date().toLocaleString(),
    }
  );

  return true;
};

export const loginService = async (email: string, password: string, ipAddress: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  if (
    process.env.SUPER_ADMIN_EMAIL &&
    process.env.SUPER_ADMIN_PASSWORD &&
    isSuperAdminEmail(normalizedEmail) &&
    password === process.env.SUPER_ADMIN_PASSWORD
  ) {
    if (process.env.SUPER_ADMIN_TOTP_ENABLED === "true") {
      await logActivity(
        "super_admin",
        normalizedEmail,
        "LOGIN_PENDING_TOTP",
        "Super Admin password accepted, awaiting TOTP/OTP",
        ipAddress
      );
      return {
        requiresTotp: true,
        tempToken: issuePendingSuperAdminToken(normalizedEmail),
        message: "Enter your authenticator code or use a backup method",
        methods: ["totp", "recovery", "email", "whatsapp"],
      };
    }

    const token = issueFullSuperAdminToken(normalizedEmail);

    await logActivity(
      "super_admin",
      normalizedEmail,
      "LOGIN",
      "Super Admin logged in via environment credentials",
      ipAddress
    );

    return {
      token,
      user: superAdminUserObject(normalizedEmail),
    };
  }

  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.email, normalizedEmail),
  });

  if (!admin) throw new Error("Invalid credentials");
  if (!admin.isCodeVerified) throw new Error("Please verify your email before signing in.");
  if (!admin.isActive) throw new Error("Account is deactivated. Please contact the Super Admin.");

  const isMatch = await bcrypt.compare(password, admin.passwordHash);
  if (!isMatch) throw new Error("Invalid credentials");

  await db
    .update(registeredAdmins)
    .set({ lastLogin: new Date(), lastSeenAt: new Date() })
    .where(eq(registeredAdmins.id, admin.id));

  const token = jwt.sign(
    { id: admin.id, email: admin.email, role: admin.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN as any }
  );

  await logActivity(
    admin.role,
    admin.email,
    "LOGIN",
    `Admin logged in: ${admin.firstName} ${admin.lastName}`,
    ipAddress
  );

  return {
    token,
    user: {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      middleName: admin.middleName,
      lastName: admin.lastName,
      phoneNumber: admin.phoneNumber,
      role: admin.role,
      canApproveDownloads: admin.canApproveDownloads,
      isActive: admin.isActive,
    },
  };
};

export const loginSuperAdminWithTotpOnlyService = async (code: string, ipAddress: string) => {
  if (process.env.SUPER_ADMIN_TOTP_ENABLED !== "true") {
    throw new Error("Authenticator-only login is not enabled.");
  }

  if (!process.env.SUPER_ADMIN_EMAIL) {
    throw new Error("Super admin not configured.");
  }

  authenticator.options = { window: 1 };

  let verified = false;
  let usedBackup = false;

  if (process.env.SUPER_ADMIN_TOTP_SECRET) {
    const valid = authenticator.check(String(code), process.env.SUPER_ADMIN_TOTP_SECRET);
    if (valid) verified = true;
  }

  if (!verified) {
    const backupCodes = getBackupCodes();
    const normalized = String(code).trim().toUpperCase();
    if (backupCodes.includes(normalized)) {
      const { usedBackupCodes } = await import("../utils/securityState.js");
      if (!usedBackupCodes.has(normalized)) {
        usedBackupCodes.add(normalized);
        verified = true;
        usedBackup = true;
      }
    }
  }

  if (!verified) {
    throw new Error("Invalid code");
  }

  await logActivity(
    "super_admin",
    process.env.SUPER_ADMIN_EMAIL,
    usedBackup ? "BACKUP_CODE_STEP1" : "TOTP_STEP1",
    usedBackup
      ? "Backup code verified, awaiting OTP"
      : "Authenticator code verified, awaiting OTP",
    ipAddress
  );

  return {
    requiresOtp: true,
    tempToken: issuePendingSuperAdminToken(process.env.SUPER_ADMIN_EMAIL),
    message: "Code verified. Choose a channel to receive your one-time code.",
    methods: ["email", "whatsapp"],
    usedBackup,
  };
};

export const sendOtpForTotpLoginService = async (
  tempToken: string,
  channel: "email" | "whatsapp",
  ipAddress: string
) => {
  let decoded: any;
  try {
    decoded = jwt.verify(tempToken, JWT_SECRET);
  } catch {
    throw new Error("Session expired");
  }

  if (decoded.purpose !== "totp_pending" || !isSuperAdminEmail(decoded.email)) {
    throw new Error("Invalid session");
  }

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = Date.now() + 5 * 60 * 1000;

  const { emailOtpStore, whatsappOtpStore } = await import("../utils/securityState.js");

  if (channel === "email") {
    emailOtpStore.set(decoded.email, { code, expires });
    const html = emailShell(
      "Super Admin Login OTP",
      "Second step of two-factor authentication",
      `
        <p style="margin:0 0 18px;">Hello <strong style="color:#0f9d58;">${superAdminName()}</strong>,</p>
        <p style="margin:0 0 16px;color:#475569;">Your authenticator code was accepted. Enter the code below to finish signing in.</p>
        ${otpCodeBox(code, "Login OTP")}
        ${infoCard(`<p style="margin:0;color:#92400e;font-size:13px;line-height:1.65;"><strong>Security notice:</strong> Never share this code with anyone. If you didn't attempt to sign in, secure your account immediately.</p>`, "#f59e0b")}
        <p style="margin:22px 0 0;color:#94a3b8;font-size:12px;line-height:1.6;">After entering this code, you will be signed in and redirected to the admin dashboard.</p>
      `
    );
    await sendEmail(
      decoded.email,
      "Super Admin Login OTP — Portfolio",
      `Your login OTP is: ${code}`,
      html
    );
  } else {
    if (!process.env.SUPER_ADMIN_PHONE_NUMBER) {
      throw new Error("Super admin phone not configured");
    }
    const { sendWhatsAppOtp } = await import("../utils/whatsapp.js");
    whatsappOtpStore.set(decoded.email, { code, expires });
    await sendWhatsAppOtp(process.env.SUPER_ADMIN_PHONE_NUMBER, code);
  }

  await logActivity(
    "super_admin",
    decoded.email,
    `${channel.toUpperCase()}_OTP_SENT_STEP2`,
    `Super Admin ${channel} OTP generated for second step`,
    ipAddress
  );

  return {
    message: channel === "email" ? "OTP sent to email" : "OTP sent via WhatsApp",
    tempToken,
  };
};

export const verifyOtpForTotpLoginService = async (
  tempToken: string,
  code: string,
  channel: "email" | "whatsapp",
  ipAddress: string
) => {
  let decoded: any;
  try {
    decoded = jwt.verify(tempToken, JWT_SECRET);
  } catch {
    throw new Error("Session expired");
  }

  if (decoded.purpose !== "totp_pending" || !isSuperAdminEmail(decoded.email)) {
    throw new Error("Invalid session");
  }

  const { emailOtpStore, whatsappOtpStore } = await import("../utils/securityState.js");
  const store = channel === "email" ? emailOtpStore : whatsappOtpStore;
  const record = store.get(decoded.email);

  if (!record || record.code !== String(code) || Date.now() > record.expires) {
    throw new Error("Invalid or expired OTP");
  }

  store.delete(decoded.email);

  const token = issueFullSuperAdminToken(decoded.email);

  await logActivity(
    "super_admin",
    decoded.email,
    `${channel.toUpperCase()}_OTP_SUCCESS_STEP2`,
    `${channel} OTP verified for TOTP-only login`,
    ipAddress
  );

  return { token, user: superAdminUserObject(decoded.email) };
};

export const verifySuperAdminTotpService = async (
  tempToken: string,
  code: string,
  ipAddress: string
) => {
  let decoded: any;
  try {
    decoded = jwt.verify(tempToken, JWT_SECRET);
  } catch {
    throw new Error("Session expired. Please log in again.");
  }

  if (decoded.purpose !== "totp_pending" || !isSuperAdminEmail(decoded.email)) {
    throw new Error("Invalid session");
  }

  authenticator.options = { window: 1 };

  if (process.env.SUPER_ADMIN_TOTP_SECRET) {
    const valid = authenticator.check(String(code), process.env.SUPER_ADMIN_TOTP_SECRET);
    if (valid) {
      const token = issueFullSuperAdminToken(decoded.email);
      await logActivity("super_admin", decoded.email, "TOTP_SUCCESS", "TOTP verified", ipAddress);
      return { token, user: superAdminUserObject(decoded.email) };
    }
  }

  const backupCodes = getBackupCodes();
  const normalized = String(code).trim().toUpperCase();
  if (backupCodes.includes(normalized)) {
    const { usedBackupCodes } = await import("../utils/securityState.js");
    if (!usedBackupCodes.has(normalized)) {
      usedBackupCodes.add(normalized);
      const token = issueFullSuperAdminToken(decoded.email);
      await logActivity(
        "super_admin",
        decoded.email,
        "BACKUP_CODE_USED",
        "Backup code used to complete login",
        ipAddress
      );
      return {
        token,
        user: superAdminUserObject(decoded.email),
        usedBackup: true,
        message: "Backup code used. Please reset TOTP and regenerate backup codes.",
      };
    }
  }

  throw new Error("Invalid code");
};

export const sendSuperAdminEmailOtpService = async (tempToken: string, ipAddress: string) => {
  let decoded: any;
  try {
    decoded = jwt.verify(tempToken, JWT_SECRET);
  } catch {
    throw new Error("Session expired");
  }

  if (decoded.purpose !== "totp_pending" || !isSuperAdminEmail(decoded.email)) {
    throw new Error("Invalid session");
  }

  const { emailOtpStore } = await import("../utils/securityState.js");
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  emailOtpStore.set(decoded.email, { code, expires: Date.now() + 5 * 60 * 1000 });

  const html = emailShell(
    "Super Admin Login OTP",
    "Two-factor authentication",
    `
      <p style="margin:0 0 18px;">Hello <strong style="color:#0f9d58;">${superAdminName()}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Use the code below to complete your login. This code is valid for 5 minutes.</p>
      ${otpCodeBox(code, "Login OTP")}
      ${infoCard(`<p style="margin:0;color:#92400e;font-size:13px;line-height:1.65;"><strong>Security notice:</strong> Never share this code with anyone. If you did not request this code, secure your account immediately.</p>`, "#f59e0b")}
      <p style="margin:22px 0 0;color:#94a3b8;font-size:12px;line-height:1.6;">This code can only be used once and will expire automatically.</p>
    `
  );

  await sendEmail(
    decoded.email,
    "Super Admin Login OTP — Portfolio",
    `Your login OTP is: ${code}`,
    html
  );

  await logActivity(
    "super_admin",
    decoded.email,
    "EMAIL_OTP_SENT",
    "Super Admin email OTP generated",
    ipAddress
  );

  return { message: "OTP sent to email" };
};

export const sendSuperAdminWhatsAppOtpService = async (tempToken: string, ipAddress: string) => {
  let decoded: any;
  try {
    decoded = jwt.verify(tempToken, JWT_SECRET);
  } catch {
    throw new Error("Session expired");
  }

  if (decoded.purpose !== "totp_pending" || !isSuperAdminEmail(decoded.email)) {
    throw new Error("Invalid session");
  }

  if (!process.env.SUPER_ADMIN_PHONE_NUMBER) {
    throw new Error("Super admin phone not configured");
  }

  const { sendWhatsAppOtp } = await import("../utils/whatsapp.js");
  const { whatsappOtpStore } = await import("../utils/securityState.js");

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  whatsappOtpStore.set(decoded.email, { code, expires: Date.now() + 5 * 60 * 1000 });

  await sendWhatsAppOtp(process.env.SUPER_ADMIN_PHONE_NUMBER, code);

  await logActivity(
    "super_admin",
    decoded.email,
    "WHATSAPP_OTP_SENT",
    "Super Admin WhatsApp OTP generated",
    ipAddress
  );

  return { message: "OTP sent via WhatsApp" };
};

export const verifySuperAdminOtpService = async (
  tempToken: string,
  code: string,
  channel: "email" | "whatsapp",
  ipAddress: string
) => {
  let decoded: any;
  try {
    decoded = jwt.verify(tempToken, JWT_SECRET);
  } catch {
    throw new Error("Session expired");
  }

  if (decoded.purpose !== "totp_pending" || !isSuperAdminEmail(decoded.email)) {
    throw new Error("Invalid session");
  }

  const { emailOtpStore, whatsappOtpStore } = await import("../utils/securityState.js");
  const store = channel === "email" ? emailOtpStore : whatsappOtpStore;
  const record = store.get(decoded.email);

  if (!record || record.code !== String(code) || Date.now() > record.expires) {
    throw new Error("Invalid or expired OTP");
  }

  store.delete(decoded.email);

  const token = issueFullSuperAdminToken(decoded.email);

  await logActivity(
    "super_admin",
    decoded.email,
    `${channel.toUpperCase()}_OTP_SUCCESS`,
    `${channel} OTP verified`,
    ipAddress
  );

  return { token, user: superAdminUserObject(decoded.email) };
};

export const generateSuperAdminTotpSecretService = async () => {
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(process.env.SUPER_ADMIN_EMAIL!, TOTP_ISSUER, secret);
  return { secret, otpauth };
};

export const verifySuperAdminTotpSetupService = async (code: string, pendingSecret: string) => {
  authenticator.options = { window: 1 };
  const valid = authenticator.check(String(code || ""), pendingSecret);
  if (!valid) throw new Error("Invalid code");

  const backupCodes = Array.from({ length: 8 }, () =>
    Math.floor(100000 + Math.random() * 900000).toString()
  );

  return { secret: pendingSecret, backupCodes };
};

export const forgotPasswordService = async (email: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSuperAdminEmail(normalizedEmail)) {
    throw new Error(
      "The Super Admin account is managed by environment configuration and cannot reset its password."
    );
  }

  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.email, normalizedEmail),
  });
  if (!admin) throw new Error("Admin with this email not found");

  const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await db
    .update(registeredAdmins)
    .set({ resetCode, resetCodeExpiresAt: expiresAt })
    .where(eq(registeredAdmins.id, admin.id));

  const html = emailShell(
    "Password Reset Code",
    "Secure your account",
    `
      <p style="margin:0 0 18px;">Hello <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">We received a request to reset your admin password. Use the code below to proceed.</p>
      <div style="background:linear-gradient(135deg,#fef3c7 0%,#fde68a 100%);border:2px dashed #f59e0b;border-radius:16px;padding:32px 24px;text-align:center;margin:28px 0;box-shadow:0 4px 20px rgba(245,158,11,0.15);">
        <div style="display:inline-block;padding:5px 14px;background:#ffffff;border-radius:999px;margin-bottom:16px;">
          <span style="color:#b45309;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Reset Code</span>
        </div>
        <div style="font-size:44px;letter-spacing:14px;font-weight:800;color:#b45309;font-family:'Courier New',monospace;margin:0;text-indent:14px;">${resetCode}</div>
        <p style="margin:16px 0 0;color:#92400e;font-size:12px;font-weight:500;">This code expires in <strong style="color:#b45309;">5 minutes</strong></p>
      </div>
      ${infoCard(`<p style="margin:0 0 8px;color:#1f2937;font-size:14px;font-weight:700;">Steps to reset your password:</p><ol style="margin:8px 0 0;padding-left:20px;color:#64748b;font-size:13px;line-height:1.9;"><li>Go to the forgot password screen</li><li>Enter the code above</li><li>Choose a new password</li><li>Sign in with your new password</li></ol>`)}
      ${infoCard(`<p style="margin:0;color:#92400e;font-size:13px;line-height:1.65;"><strong>Didn't request this?</strong> You can safely ignore this email — your password will remain unchanged.</p>`, "#f59e0b")}
      <p style="margin:22px 0 0;color:#94a3b8;font-size:12px;line-height:1.6;">If someone else requested this reset, contact the Super Admin to secure your account.</p>
    `
  );

  await sendEmail(
    normalizedEmail,
    "Password Reset Code — Portfolio Admin",
    `Your reset code is: ${resetCode}`,
    html
  );

  await notifySuperAdmin(
    "Password Reset Requested",
    "An administrator has requested a password reset.",
    {
      Email: admin.email,
      Name: `${admin.firstName} ${admin.lastName}`,
      "Requested At": new Date().toLocaleString(),
    }
  );
};

export const verifyResetCodeService = async (email: string, code: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSuperAdminEmail(normalizedEmail)) {
    throw new Error(
      "The Super Admin account is managed by environment configuration and cannot reset its password."
    );
  }

  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.email, normalizedEmail),
  });

  if (!admin || !admin.resetCode || admin.resetCode !== code) throw new Error("Invalid reset code");
  if (admin.resetCodeExpiresAt && new Date() > admin.resetCodeExpiresAt) {
    throw new Error("Reset code has expired. Please request a new one.");
  }

  await db
    .update(registeredAdmins)
    .set({ isCodeVerified: true })
    .where(eq(registeredAdmins.id, admin.id));

  return true;
};

export const resetPasswordService = async (email: string, newPassword: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSuperAdminEmail(normalizedEmail)) {
    throw new Error(
      "The Super Admin account is managed by environment configuration and cannot reset its password."
    );
  }

  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.email, normalizedEmail),
  });
  if (!admin) throw new Error("Admin not found");
  if (!admin.isCodeVerified) throw new Error("You must verify your reset code before changing your password.");

  const passwordHash = await bcrypt.hash(newPassword, 10);

  await db
    .update(registeredAdmins)
    .set({ passwordHash, resetCode: null, resetCodeExpiresAt: null })
    .where(eq(registeredAdmins.id, admin.id));

  const html = emailShell(
    "Password Reset Successful",
    "Your account is secure",
    `
      <p style="margin:0 0 18px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Your password has been <strong style="color:#0f9d58;">successfully reset</strong>. You can now sign in with your new password.</p>
      ${infoCard(`<p style="margin:0 0 8px;color:#1f2937;font-size:14px;font-weight:700;">Security checklist:</p><ul style="margin:8px 0 0;padding-left:20px;color:#64748b;font-size:13px;line-height:1.9;"><li>Your new password is now active</li><li>All reset codes have been cleared</li><li>You can sign in from any device</li></ul>`)}
      ${infoCard(`<p style="margin:0;color:#991b1b;font-size:13px;line-height:1.65;"><strong>Security notice:</strong> If you did not make this change, contact the Super Admin immediately to secure your account.</p>`, "#ef4444")}
      <p style="margin:22px 0 0;color:#94a3b8;font-size:12px;line-height:1.6;">This is an automated message confirming a successful password change on your account.</p>
    `
  );

  await sendEmail(
    admin.email,
    "Password Reset Successful",
    "Your password has been successfully reset.",
    html
  );

  await notifySuperAdmin(
    "Admin Password Reset Completed",
    "An administrator has successfully reset their password.",
    {
      Email: admin.email,
      Name: `${admin.firstName} ${admin.lastName}`,
      "Reset At": new Date().toLocaleString(),
    }
  );
};

export const getMeService = async (id: number) => {
  if (id === 0) {
    return {
      id: 0,
      email: process.env.SUPER_ADMIN_EMAIL!,
      firstName: process.env.SUPER_ADMIN_FIRST_NAME || "Super",
      middleName: process.env.SUPER_ADMIN_MIDDLE_NAME || null,
      lastName: process.env.SUPER_ADMIN_LAST_NAME || "Admin",
      phoneNumber: process.env.SUPER_ADMIN_PHONE_NUMBER || "",
      role: "super_admin" as const,
      canApproveDownloads: true,
      isActive: true,
      lastLogin: null,
    };
  }

  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.id, id),
  });
  if (!admin) throw new Error("Admin not found");

  return {
    id: admin.id,
    email: admin.email,
    firstName: admin.firstName,
    middleName: admin.middleName,
    lastName: admin.lastName,
    phoneNumber: admin.phoneNumber,
    role: admin.role,
    canApproveDownloads: admin.canApproveDownloads,
    isActive: admin.isActive,
    lastLogin: admin.lastLogin,
  };
};