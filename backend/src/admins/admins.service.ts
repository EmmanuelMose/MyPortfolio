import db from "../Drizzle/db.js";
import { admins, registeredAdmins, setting, activityLogs } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";
import { sendEmail } from "../mailer/mailer.js";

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

const identifierFor = (superAdminId: number) =>
  superAdminId === 0 ? "env-super-admin" : superAdminId.toString();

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

const btn = (href: string, label: string) =>
  `<a href="${href}" style="display: inline-block; margin: 12px 0; padding: 12px 24px; background: #42e642; color: #000000; font-weight: 700; text-decoration: none; border-radius: 8px;">${label}</a>`;

export const listAdminsService = async () => {
  const registered = await db.query.registeredAdmins.findMany();
  const allInvites = await db.query.admins.findMany();
  const registeredEmails = new Set(registered.map((a) => a.email));
  const pendingInvites = allInvites.filter((a) => !registeredEmails.has(a.email));

  return {
    registered,
    pendingInvites,
    totalRegistered: registered.length,
    totalPending: pendingInvites.length,
  };
};

export const getAdminByIdService = async (id: number) => {
  const found = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.id, id),
  });
  if (!found) throw new Error("Admin not found");
  return found;
};

export const inviteAdminService = async (
  email: string,
  inviterId: number,
  ipAddress: string
) => {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSuperAdminEmail(normalizedEmail)) {
    throw new Error("The Super Admin email is reserved and cannot be invited.");
  }

  const existingRegistered = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.email, normalizedEmail),
  });
  if (existingRegistered) throw new Error("An account with this email already exists.");

  const existingInvite = await db.query.admins.findFirst({
    where: eq(admins.email, normalizedEmail),
  });
  if (existingInvite) throw new Error("This email has already been invited.");

  const limitSetting = await db.query.setting.findFirst({
    where: eq(setting.settingKey, "max_admin_limit"),
  });
  const maxLimit = limitSetting ? parseInt(limitSetting.settingValue) : 5;

  const registered = await db.query.registeredAdmins.findMany();
  const allInvites = await db.query.admins.findMany();
  const registeredEmails = new Set(registered.map((a) => a.email));
  const pendingInvites = allInvites.filter((a) => !registeredEmails.has(a.email));

  if (registered.length + pendingInvites.length >= maxLimit) {
    throw new Error(`Maximum admin limit of ${maxLimit} reached.`);
  }

  const [invite] = await db
    .insert(admins)
    .values({ email: normalizedEmail, addedBy: inviterId === 0 ? null : inviterId })
    .returning();

  const registerLink = `${process.env.ADMIN_FRONTEND_URL}/register?email=${encodeURIComponent(normalizedEmail)}`;

  const html = emailShell(
    "You've Been Invited",
    `
      <p>Hello,</p>
      <p>You have been invited to manage <strong>Emmanuel Guru's Portfolio</strong> as an administrator.</p>
      <p>Register using this email address: <strong>${normalizedEmail}</strong></p>
      ${btn(registerLink, "Complete Registration")}
      <p style="color:#666; font-size:13px;">If the button doesn't work, copy and paste this link into your browser:<br/>
        <a href="${registerLink}" style="color:#1565C0;">${registerLink}</a>
      </p>
      <p style="color:#888; font-size:12px; margin-top:20px;">If you weren't expecting this, you can safely ignore this email.</p>
    `
  );

  try {
    await sendEmail(
      normalizedEmail,
      "Admin Invitation — Emmanuel Guru Portfolio",
      `You have been invited to be an admin. Register at ${registerLink} using email ${normalizedEmail}`,
      html
    );
  } catch (emailError: any) {
    await db.delete(admins).where(eq(admins.id, invite.id));
    throw new Error(
      `Invite created but email failed to send: ${emailError.message}. Please check email configuration and try again.`
    );
  }

  await logActivity(
    "super_admin",
    identifierFor(inviterId),
    "INVITE_ADMIN",
    `Invited new admin: ${normalizedEmail}`,
    ipAddress
  );

  return invite;
};

export const updateAdminService = async (
  adminId: number,
  data: {
    firstName?: string;
    middleName?: string | null;
    lastName?: string;
    phoneNumber?: string;
  },
  superAdminId: number,
  ipAddress: string
) => {
  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.id, adminId),
  });
  if (!admin) throw new Error("Admin not found");
  if (admin.role === "super_admin" || isSuperAdminEmail(admin.email)) {
    throw new Error("Cannot edit a Super Admin via this endpoint.");
  }

  const updates: Record<string, any> = {};
  if (data.firstName !== undefined) updates.firstName = data.firstName;
  if (data.middleName !== undefined) updates.middleName = data.middleName || null;
  if (data.lastName !== undefined) updates.lastName = data.lastName;
  if (data.phoneNumber !== undefined) updates.phoneNumber = data.phoneNumber;

  if (Object.keys(updates).length === 0) throw new Error("No changes supplied");

  const [updated] = await db
    .update(registeredAdmins)
    .set(updates)
    .where(eq(registeredAdmins.id, adminId))
    .returning();

  await logActivity(
    "super_admin",
    identifierFor(superAdminId),
    "UPDATE_ADMIN",
    `Updated admin: ${admin.email}`,
    ipAddress
  );

  return updated;
};

export const toggleAdminPermissionService = async (
  adminId: number,
  canApproveDownloads: boolean,
  superAdminId: number,
  ipAddress: string
) => {
  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.id, adminId),
  });
  if (!admin) throw new Error("Admin not found");
  if (admin.role === "super_admin" || isSuperAdminEmail(admin.email)) {
    throw new Error("Cannot toggle permissions for a Super Admin.");
  }

  const [updated] = await db
    .update(registeredAdmins)
    .set({ canApproveDownloads })
    .where(eq(registeredAdmins.id, adminId))
    .returning();

  await logActivity(
    "super_admin",
    identifierFor(superAdminId),
    canApproveDownloads ? "GRANT_DOWNLOAD_APPROVAL" : "REVOKE_DOWNLOAD_APPROVAL",
    `${canApproveDownloads ? "Granted" : "Revoked"} download approval permission for ${admin.email}`,
    ipAddress
  );

  const html = emailShell(
    canApproveDownloads ? "Permission Granted" : "Permission Revoked",
    canApproveDownloads
      ? `<p>Hi ${admin.firstName},</p><p>You have been <strong>granted permission to approve download requests</strong> on the portfolio admin panel.</p>`
      : `<p>Hi ${admin.firstName},</p><p>Your permission to approve download requests has been <strong>revoked</strong>.</p>`
  );

  try {
    await sendEmail(
      admin.email,
      canApproveDownloads
        ? "Download Approval Permission Granted — Portfolio Admin"
        : "Download Approval Permission Revoked — Portfolio Admin",
      canApproveDownloads
        ? "You have been granted download approval permission."
        : "Your download approval permission has been revoked.",
      html
    );
  } catch (emailError: any) {
    throw new Error(
      `Permission updated, but email notification failed: ${emailError.message}`
    );
  }

  return updated;
};

export const toggleAdminActiveService = async (
  adminId: number,
  isActive: boolean,
  superAdminId: number,
  ipAddress: string
) => {
  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.id, adminId),
  });
  if (!admin) throw new Error("Admin not found");
  if (admin.role === "super_admin" || isSuperAdminEmail(admin.email)) {
    throw new Error("Cannot deactivate a Super Admin.");
  }

  const [updated] = await db
    .update(registeredAdmins)
    .set({ isActive })
    .where(eq(registeredAdmins.id, adminId))
    .returning();

  await logActivity(
    "super_admin",
    identifierFor(superAdminId),
    isActive ? "ACTIVATE_ADMIN" : "DEACTIVATE_ADMIN",
    `${isActive ? "Activated" : "Deactivated"} admin: ${admin.email}`,
    ipAddress
  );

  const html = emailShell(
    isActive ? "Account Reactivated" : "Account Deactivated",
    isActive
      ? `<p>Hi ${admin.firstName},</p><p>Your admin account has been <strong>reactivated</strong>. You can sign in again.</p>`
      : `<p>Hi ${admin.firstName},</p><p>Your admin account has been <strong>deactivated</strong>. You will not be able to sign in until reactivated.</p>`
  );

  try {
    await sendEmail(
      admin.email,
      isActive
        ? "Admin Account Reactivated — Portfolio"
        : "Admin Account Deactivated — Portfolio",
      isActive
        ? "Your admin account has been reactivated."
        : "Your admin account has been deactivated.",
      html
    );
  } catch (emailError: any) {
    throw new Error(
      `Status updated, but email notification failed: ${emailError.message}`
    );
  }

  return updated;
};

export const deleteAdminService = async (
  adminId: number,
  superAdminId: number,
  ipAddress: string
) => {
  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.id, adminId),
  });
  if (!admin) throw new Error("Admin not found");
  if (admin.role === "super_admin" || isSuperAdminEmail(admin.email)) {
    throw new Error("Cannot delete a Super Admin.");
  }

  await db.delete(registeredAdmins).where(eq(registeredAdmins.id, adminId));
  await db.delete(admins).where(eq(admins.email, admin.email));

  await logActivity(
    "super_admin",
    identifierFor(superAdminId),
    "DELETE_ADMIN",
    `Deleted admin: ${admin.email}`,
    ipAddress
  );

  const html = emailShell(
    "Admin Account Removed",
    `<p>Hi ${admin.firstName},</p><p>Your administrator account on <strong>Emmanuel Guru's Portfolio</strong> has been permanently removed.</p>`
  );

  try {
    await sendEmail(
      admin.email,
      "Admin Account Removed — Portfolio",
      "Your administrator account has been removed.",
      html
    );
  } catch (emailError: any) {
    console.error(`Deletion email failed for ${admin.email}:`, emailError.message);
  }

  return { deleted: true, email: admin.email };
};

export const deleteInviteService = async (
  inviteId: number,
  superAdminId: number,
  ipAddress: string
) => {
  const invite = await db.query.admins.findFirst({
    where: eq(admins.id, inviteId),
  });
  if (!invite) throw new Error("Invite not found");

  await db.delete(admins).where(eq(admins.id, inviteId));

  await logActivity(
    "super_admin",
    identifierFor(superAdminId),
    "DELETE_INVITE",
    `Deleted pending invite: ${invite.email}`,
    ipAddress
  );

  return { deleted: true, email: invite.email };
};

export const resendVerificationService = async (email: string, ipAddress: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSuperAdminEmail(normalizedEmail)) {
    throw new Error("The Super Admin account does not require email verification.");
  }

  const admin = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.email, normalizedEmail),
  });
  if (!admin) throw new Error("Admin not found");
  if (admin.isCodeVerified) throw new Error("Account is already verified");

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await db
    .update(registeredAdmins)
    .set({ resetCode: code, resetCodeExpiresAt: expiresAt })
    .where(eq(registeredAdmins.id, admin.id));

  const html = emailShell(
    "New Verification Code",
    `
      <p>Hi ${admin.firstName},</p>
      <p>Your new verification code is:</p>
      <div style="background: #f0f4ff; padding: 16px; border-radius: 8px; text-align: center; font-size: 28px; letter-spacing: 8px; font-weight: 800; color: #1565C0; margin: 16px 0;">
        ${code}
      </div>
      <p style="color:#666; font-size:13px;">This code expires in 15 minutes.</p>
    `
  );

  await sendEmail(
    admin.email,
    "New Verification Code — Portfolio",
    `Your verification code is: ${code}`,
    html
  );

  await logActivity("admin", admin.email, "RESEND_CODE", "Resent verification code", ipAddress);

  return true;
};