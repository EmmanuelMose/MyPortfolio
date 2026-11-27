import db from "../Drizzle/db.js";
import { admins, registeredAdmins, activityLogs } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { sendEmail } from "../mailer/mailer.js";

const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1d";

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

const emailShell = (title: string, bodyHtml: string) => `
  <div style="font-family: Inter, Arial, sans-serif; background: #f5f5f5; padding: 30px 15px;">
    <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e5e5e5;">
      <div style="background: linear-gradient(135deg, #42e642, #429b42); padding: 22px 24px;">
        <h1 style="margin: 0; color: #000; font-size: 20px; font-weight: 800;">${title}</h1>
      </div>
      <div style="padding: 26px 24px; color: #222; font-size: 14px; line-height: 1.7;">
        ${bodyHtml}
      </div>
      <div style="padding: 14px 24px; border-top: 1px solid #eeeeee; background: #fafafa; color: #888; font-size: 12px; text-align: center;">
        Emmanuel Guru Portfolio Admin
      </div>
    </div>
  </div>
`;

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
    `
      <p>Hi ${firstName},</p>
      <p>Please verify your email to activate your admin account.</p>
      <p>Your 6-digit verification code is:</p>
      <div style="background: #f0f4ff; padding: 16px; border-radius: 8px; text-align: center; font-size: 28px; letter-spacing: 8px; font-weight: 800; color: #1565C0; margin: 16px 0;">
        ${verificationCode}
      </div>
      <p style="color:#666; font-size:13px;">This code expires in 15 minutes.</p>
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

  await db.delete(admins).where(eq(admins.email, normalizedEmail));

  const loginLink = `${process.env.ADMIN_FRONTEND_URL}/login`;

  const html = emailShell(
    "Welcome to the Admin Panel",
    `
      <p>Hi ${admin.firstName},</p>
      <p>Your account has been <strong>successfully verified</strong>. You can now sign in.</p>
      <a href="${loginLink}" style="display: inline-block; margin: 12px 0; padding: 12px 24px; background: #42e642; color: #000000; font-weight: 700; text-decoration: none; border-radius: 8px;">Go to Login</a>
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
    const token = jwt.sign(
      { id: 0, email: normalizedEmail, role: "super_admin" },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN as any }
    );

    await logActivity(
      "super_admin",
      normalizedEmail,
      "LOGIN",
      "Super Admin logged in via environment credentials",
      ipAddress
    );

    return {
      token,
      user: {
        id: 0,
        email: normalizedEmail,
        firstName: process.env.SUPER_ADMIN_FIRST_NAME || "Super",
        middleName: process.env.SUPER_ADMIN_MIDDLE_NAME || null,
        lastName: process.env.SUPER_ADMIN_LAST_NAME || "Admin",
        phoneNumber: process.env.SUPER_ADMIN_PHONE_NUMBER || "",
        role: "super_admin" as const,
        canApproveDownloads: true,
        isActive: true,
      },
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
    .set({ lastLogin: new Date() })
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
    .set({ resetCode, resetCodeExpiresAt: expiresAt, isCodeVerified: false })
    .where(eq(registeredAdmins.id, admin.id));

  const html = emailShell(
    "Password Reset Code",
    `
      <p>Hello ${admin.firstName},</p>
      <p>Your 6-digit password reset code is:</p>
      <div style="background: #f0f4ff; padding: 16px; border-radius: 8px; text-align: center; font-size: 28px; letter-spacing: 8px; font-weight: 800; color: #1565C0; margin: 16px 0;">
        ${resetCode}
      </div>
      <p style="color:#666; font-size:13px;">This code expires in 5 minutes.</p>
    `
  );

  await sendEmail(
    normalizedEmail,
    "Password Reset Code — Portfolio Admin",
    `Your reset code is: ${resetCode}`,
    html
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
    .set({ passwordHash, isCodeVerified: false, resetCode: null, resetCodeExpiresAt: null })
    .where(eq(registeredAdmins.id, admin.id));

  const html = emailShell(
    "Password Reset Successful",
    `<p>Hi ${admin.firstName},</p><p>Your password has been successfully reset. If you did not make this change, contact the Super Admin immediately.</p>`
  );

  await sendEmail(
    admin.email,
    "Password Reset Successful",
    "Your password has been successfully reset.",
    html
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