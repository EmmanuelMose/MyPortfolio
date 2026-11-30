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

const emailShell = (title: string, subtitle: string, bodyHtml: string) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#eef2f6;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f6;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#0f9d58 0%,#42e642 50%,#8ef58e 100%);padding:36px 32px;text-align:center;">
              <h1 style="margin:0;color:#0a2e0a;font-size:22px;font-weight:800;letter-spacing:-0.3px;">${title}</h1>
              <p style="margin:8px 0 0;color:#1a4d1a;font-size:13px;font-weight:500;">${subtitle}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 32px;color:#1f2937;font-size:15px;line-height:1.75;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:24px 32px;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0;color:#64748b;font-size:12px;line-height:1.5;">Emmanuel Guru Portfolio Admin</p>
              <p style="margin:6px 0 0;color:#94a3b8;font-size:11px;">This is an automated message. Please do not reply directly.</p>
            </td>
          </tr>
        </table>
        <p style="margin:24px 0 0;color:#94a3b8;font-size:11px;">© ${new Date().getFullYear()} Emmanuel Guru Portfolio. All rights reserved.</p>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const infoCard = (content: string, accent: string = "#0f9d58") => `
  <div style="background:#f8fafc;border-left:4px solid ${accent};border-radius:10px;padding:20px 24px;margin:20px 0;">
    ${content}
  </div>
`;

const actionButton = (href: string, label: string) => `
  <div style="text-align:center;margin:28px 0;">
    <a href="${href}" style="display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#0f9d58 0%,#42e642 100%);color:#ffffff;font-weight:700;font-size:15px;text-decoration:none;border-radius:10px;box-shadow:0 4px 14px rgba(15,157,88,0.35);">${label}</a>
  </div>
`;

const detailsTable = (rows: Record<string, any>) => {
  const body = Object.entries(rows)
    .map(
      ([k, v]) =>
        `<tr>
          <td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;width:40%;">${k}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;">${v ?? "N/A"}</td>
        </tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:#f8fafc;border-radius:12px;overflow:hidden;margin:20px 0;"><tbody>${body}</tbody></table>`;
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
      <p style="margin:0 0 16px;">Hello <strong style="color:#0f9d58;">${superAdminName()}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">${description}</p>
      ${detailsTable(details)}
      <p style="margin:20px 0 0;color:#94a3b8;font-size:12px;">This is an automated notification from the Portfolio Admin System.</p>
    `
  );
  try {
    await sendEmail(to, `[Super Admin] ${subject} — Portfolio`, description, html);
  } catch (e: any) {
    console.error(`Super admin notification failed: ${e.message}`);
  }
};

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
    "Join the portfolio admin team",
    `
      <p style="margin:0 0 16px;">Hello,</p>
      <p style="margin:0 0 16px;color:#475569;">You have been invited to manage <strong style="color:#0f9d58;">Emmanuel Guru's Portfolio</strong> as an administrator.</p>
      ${infoCard(`<p style="margin:0 0 8px;color:#1f2937;font-size:14px;font-weight:600;">Register with this email:</p><p style="margin:0;color:#0f9d58;font-size:16px;font-weight:700;word-break:break-all;">${normalizedEmail}</p>`)}
      ${actionButton(registerLink, "Complete Registration")}
      <p style="margin:16px 0 0;color:#94a3b8;font-size:12px;text-align:center;">Or copy this link: <a href="${registerLink}" style="color:#4285f4;word-break:break-all;">${registerLink}</a></p>
      ${infoCard(`<p style="margin:0;color:#64748b;font-size:13px;">If you weren't expecting this invitation, you can safely ignore this email.</p>`, "#94a3b8")}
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

  await notifySuperAdmin(
    "Admin Invitation Sent",
    "An invitation has been sent to a new administrator.",
    {
      "Invited Email": normalizedEmail,
      "Invited By": inviterId === 0 ? "Super Admin" : `Admin ID: ${inviterId}`,
      Status: "Pending Registration",
      "Invitation Link": registerLink,
    }
  );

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

  const changedFields = Object.keys(updates).filter((k) => k !== "updatedAt");

  if (changedFields.length > 0) {
    const changesRows = changedFields
      .map(
        (f) =>
          `<tr><td style="padding:8px;border-bottom:1px solid #eee;"><strong>${f}:</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${(admin as any)[f] ?? "N/A"} → ${updates[f] ?? "N/A"}</td></tr>`
      )
      .join("");
    const html = emailShell(
      "Profile Updated",
      "Your details have been changed",
      `
        <p style="margin:0 0 16px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
        <p style="margin:0 0 16px;color:#475569;">Your admin profile has been updated by the Super Admin.</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;background:#f8fafc;border-radius:8px;">
          <tbody>${changesRows}</tbody>
        </table>
        ${infoCard(`<p style="margin:0;color:#64748b;font-size:13px;">If you didn't expect this change, contact the Super Admin immediately.</p>`, "#f59e0b")}
      `
    );
    try {
      await sendEmail(admin.email, "Profile Updated — Portfolio Admin", "Your admin profile has been updated.", html);
    } catch (e: any) {
      console.error(`Admin profile update email failed: ${e.message}`);
    }
  }

  await notifySuperAdmin(
    "Admin Profile Updated",
    "An administrator's profile has been updated.",
    {
      "Admin Email": admin.email,
      "Admin Name": `${admin.firstName} ${admin.lastName}`,
      "Fields Changed": changedFields.join(", "),
      "Updated By": superAdminId === 0 ? "Super Admin" : `Admin ID: ${superAdminId}`,
    }
  );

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

  const adminHtml = emailShell(
    canApproveDownloads ? "Permission Granted" : "Permission Revoked",
    canApproveDownloads ? "You have new capabilities" : "Access level updated",
    canApproveDownloads
      ? `<p style="margin:0 0 16px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
         <p style="margin:0 0 16px;color:#475569;">You have been <strong style="color:#0f9d58;">granted permission to approve download requests</strong> on the portfolio admin panel.</p>
         ${infoCard(`<p style="margin:0 0 8px;color:#1f2937;font-size:14px;font-weight:600;">What this means:</p><ul style="margin:8px 0 0;padding-left:20px;color:#64748b;font-size:13px;"><li>Review download requests from users</li><li>Approve or reject pending requests</li><li>Help maintain the download workflow</li></ul>`)}`
      : `<p style="margin:0 0 16px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
         <p style="margin:0 0 16px;color:#475569;">Your permission to approve download requests has been <strong style="color:#ef4444;">revoked</strong>.</p>
         ${infoCard(`<p style="margin:0;color:#64748b;font-size:13px;">You will no longer be able to approve or reject download requests. Contact the Super Admin if you believe this was a mistake.</p>`, "#ef4444")}`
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
      adminHtml
    );
  } catch (emailError: any) {
    throw new Error(`Permission updated, but email notification failed: ${emailError.message}`);
  }

  await notifySuperAdmin(
    canApproveDownloads
      ? "Download Approval Permission Granted"
      : "Download Approval Permission Revoked",
    `Download approval permission has been ${canApproveDownloads ? "granted to" : "revoked from"} an administrator.`,
    {
      "Admin Email": admin.email,
      "Admin Name": `${admin.firstName} ${admin.lastName}`,
      Permission: "Can Approve Downloads",
      "New Value": canApproveDownloads ? "Granted" : "Revoked",
      "Action By": superAdminId === 0 ? "Super Admin" : `Admin ID: ${superAdminId}`,
    }
  );

  await logActivity(
    "super_admin",
    identifierFor(superAdminId),
    canApproveDownloads ? "GRANT_DOWNLOAD_APPROVAL" : "REVOKE_DOWNLOAD_APPROVAL",
    `${canApproveDownloads ? "Granted" : "Revoked"} download approval permission for ${admin.email}`,
    ipAddress
  );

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

  const adminHtml = emailShell(
    isActive ? "Account Reactivated" : "Account Deactivated",
    isActive ? "Welcome back" : "Access has been paused",
    isActive
      ? `<p style="margin:0 0 16px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
         <p style="margin:0 0 16px;color:#475569;">Your admin account has been <strong style="color:#0f9d58;">reactivated</strong>. You can sign in again and resume your duties.</p>
         ${actionButton(`${process.env.ADMIN_FRONTEND_URL}/login`, "Sign In Now")}`
      : `<p style="margin:0 0 16px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
         <p style="margin:0 0 16px;color:#475569;">Your admin account has been <strong style="color:#ef4444;">deactivated</strong>.</p>
         ${infoCard(`<p style="margin:0;color:#64748b;font-size:13px;">You will not be able to sign in or access the admin panel until reactivated. Please contact the Super Admin for more information.</p>`, "#ef4444")}`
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
      adminHtml
    );
  } catch (emailError: any) {
    throw new Error(`Status updated, but email notification failed: ${emailError.message}`);
  }

  await notifySuperAdmin(
    isActive ? "Admin Account Reactivated" : "Admin Account Deactivated",
    "An administrator's account status has been changed.",
    {
      "Admin Email": admin.email,
      "Admin Name": `${admin.firstName} ${admin.lastName}`,
      Status: isActive ? "Activated" : "Deactivated",
      "Action By": superAdminId === 0 ? "Super Admin" : `Admin ID: ${superAdminId}`,
      Timestamp: new Date().toLocaleString(),
    }
  );

  await logActivity(
    "super_admin",
    identifierFor(superAdminId),
    isActive ? "ACTIVATE_ADMIN" : "DEACTIVATE_ADMIN",
    `${isActive ? "Activated" : "Deactivated"} admin: ${admin.email}`,
    ipAddress
  );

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

  const adminHtml = emailShell(
    "Admin Account Removed",
    "Your access has been terminated",
    `
      <p style="margin:0 0 16px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Your administrator account on <strong style="color:#0f9d58;">Emmanuel Guru's Portfolio</strong> has been permanently removed.</p>
      ${infoCard(`<p style="margin:0;color:#64748b;font-size:13px;">You will no longer have access to the admin panel or any associated features. If you believe this was a mistake, please contact the Super Admin.</p>`, "#ef4444")}
    `
  );
  try {
    await sendEmail(
      admin.email,
      "Admin Account Removed — Portfolio",
      "Your administrator account has been removed.",
      adminHtml
    );
  } catch (emailError: any) {
    console.error(`Deletion email failed for ${admin.email}:`, emailError.message);
  }

  await db.delete(registeredAdmins).where(eq(registeredAdmins.id, adminId));
  await db.delete(admins).where(eq(admins.email, admin.email));

  await notifySuperAdmin(
    "Admin Account Deleted",
    "An administrator's account has been permanently deleted.",
    {
      "Admin Email": admin.email,
      "Admin Name": `${admin.firstName} ${admin.lastName}`,
      Role: admin.role,
      "Deleted By": superAdminId === 0 ? "Super Admin" : `Admin ID: ${superAdminId}`,
      Timestamp: new Date().toLocaleString(),
    }
  );

  await logActivity(
    "super_admin",
    identifierFor(superAdminId),
    "DELETE_ADMIN",
    `Deleted admin: ${admin.email}`,
    ipAddress
  );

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

  await notifySuperAdmin(
    "Pending Invite Deleted",
    "A pending admin invitation has been cancelled.",
    {
      "Invited Email": invite.email,
      "Deleted By": superAdminId === 0 ? "Super Admin" : `Admin ID: ${superAdminId}`,
      Timestamp: new Date().toLocaleString(),
    }
  );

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
    "Here is your fresh code",
    `
      <p style="margin:0 0 16px;">Hi <strong style="color:#0f9d58;">${admin.firstName}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">You requested a new verification code. Here it is:</p>
      <div style="background:linear-gradient(135deg,#f0f4ff 0%,#e8f0fe 100%);border:2px dashed #4285f4;border-radius:12px;padding:24px;text-align:center;margin:24px 0;">
        <p style="margin:0 0 12px;color:#5f6368;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">Verification Code</p>
        <div style="font-size:38px;letter-spacing:12px;font-weight:800;color:#1a73e8;font-family:'Courier New',monospace;margin:0;">${code}</div>
        <p style="margin:12px 0 0;color:#80868b;font-size:12px;">This code expires in 15 minutes</p>
      </div>
      ${infoCard(`<p style="margin:0;color:#64748b;font-size:13px;"><strong>Security tip:</strong> Never share this code with anyone.</p>`, "#f59e0b")}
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