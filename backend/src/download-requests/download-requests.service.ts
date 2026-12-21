import crypto from "crypto";
import db from "../Drizzle/db.js";
import {
  downloadRequests,
  activityLogs,
  heroProfile,
  resume,
  certifications,
  setting,
  registeredAdmins,
} from "../Drizzle/schema.js";
import { eq, desc, and } from "drizzle-orm";
import { sendEmail } from "../mailer/mailer.js";

const VALID_REQUEST_TYPES = ["CV", "RESUME", "CERTIFICATION"];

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

const resolveApproverLabel = async (adminId: number): Promise<string> => {
  if (adminId === 0) return "Super Admin (env credentials)";
  const found = await db.query.registeredAdmins.findFirst({
    where: eq(registeredAdmins.id, adminId),
  });
  if (!found) return `Admin ID: ${adminId}`;
  return `${found.firstName} ${found.lastName} <${found.email}>`;
};

const getSuperAdminEmail = async (): Promise<string | null> => {
  const settingRow = await db.query.setting.findFirst({
    where: eq(setting.settingKey, "super_admin_email"),
  });
  return settingRow?.settingValue || process.env.SUPER_ADMIN_EMAIL || null;
};

const getApproverEmails = async (): Promise<string[]> => {
  const emails = new Set<string>();

  const superEmail = await getSuperAdminEmail();
  if (superEmail) emails.add(superEmail.toLowerCase());

  const approvers = await db.query.registeredAdmins.findMany({
    where: and(
      eq(registeredAdmins.isActive, true),
      eq(registeredAdmins.canApproveDownloads, true)
    ),
  });

  approvers.forEach((a) => {
    if (a.email) emails.add(a.email.toLowerCase());
  });

  return Array.from(emails);
};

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
  } catch (e) {
    console.error("Failed to log activity:", e);
  }
};

const resolveFileUrl = async (requestType: string, targetId: number | null) => {
  if (requestType === "CV") {
    const profile = await db.query.heroProfile.findFirst();
    if (!profile) throw new Error("Hero profile not found");
    const url = profile.cvCloudinaryUrl || profile.cvUploadUrl;
    if (!url) throw new Error("CV not available");
    return url;
  }

  if (requestType === "RESUME") {
    const resumeRecord = await db.query.resume.findFirst();
    if (!resumeRecord) throw new Error("Resume not found");
    const url = resumeRecord.fileCloudinaryUrl || resumeRecord.fileUrl;
    if (!url) throw new Error("Resume not available");
    return url;
  }

  if (requestType === "CERTIFICATION") {
    if (!targetId) throw new Error("targetId is required for CERTIFICATION");
    const cert = await db.query.certifications.findFirst({
      where: eq(certifications.id, targetId),
    });
    if (!cert) throw new Error("Certification not found");
    const url = cert.imageCloudinaryUrl || cert.imageUrl;
    if (!url) throw new Error("Certification file not available");
    return url;
  }

  throw new Error("Invalid requestType");
};

const resolveResourceLabel = async (
  requestType: string,
  targetId: number | null
): Promise<string> => {
  if (requestType === "CERTIFICATION" && targetId) {
    const cert = await db.query.certifications.findFirst({
      where: eq(certifications.id, targetId),
    });
    if (cert) return `Certification: ${cert.title}`;
  }
  if (requestType === "CV") return "Curriculum Vitae (CV)";
  if (requestType === "RESUME") return "Resume";
  return requestType;
};

export const createDownloadRequestService = async (
  data: {
    requestType: string;
    targetId?: number | null;
    requesterEmail: string;
    requesterName?: string | null;
    reason?: string | null;
  },
  ipAddress: string
) => {
  if (!VALID_REQUEST_TYPES.includes(data.requestType)) {
    throw new Error(`requestType must be one of: ${VALID_REQUEST_TYPES.join(", ")}`);
  }

  const normalizedTargetId: number | null =
    data.targetId === undefined || data.targetId === null ? null : data.targetId;

  if (data.requestType === "CERTIFICATION" && !normalizedTargetId) {
    throw new Error("targetId (certification ID) is required when requestType is CERTIFICATION");
  }

  const trimmedEmail = String(data.requesterEmail).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    throw new Error("Enter a valid email address");
  }

  const trimmedName = data.requesterName ? String(data.requesterName).trim() : "";
  if (trimmedName.length < 2) {
    throw new Error("Please enter your full name");
  }

  const trimmedReason = data.reason ? String(data.reason).trim() : "";
  if (trimmedReason.length < 10) {
    throw new Error("Please provide a reason (at least 10 characters)");
  }

  const enabledSetting = await db.query.setting.findFirst({
    where: eq(setting.settingKey, "downloads_enabled"),
  });
  if (!enabledSetting || enabledSetting.settingValue !== "true") {
    throw new Error("Downloads are currently disabled. Please try again later.");
  }

  const existing = await db.query.downloadRequests.findFirst({
    where: and(
      eq(downloadRequests.requesterEmail, trimmedEmail),
      eq(downloadRequests.requestType, data.requestType),
      eq(downloadRequests.status, "PENDING")
    ),
  });
  if (existing) {
    throw new Error("You already have a pending request for this resource. Please wait for approval.");
  }

  const [newRequest] = await db
    .insert(downloadRequests)
    .values({
      requestType: data.requestType,
      targetId: normalizedTargetId,
      requesterEmail: trimmedEmail,
      requesterName: trimmedName,
      reason: trimmedReason,
      status: "PENDING",
    })
    .returning();

  const resourceLabel = await resolveResourceLabel(data.requestType, normalizedTargetId);

  const visitorHtml = emailShell(
    "Your Request Has Been Received",
    "Stay tuned — we are reviewing your request",
    `
      <p style="margin:0 0 16px;">Hello <strong style="color:#0f9d58;">${trimmedName}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Thank you for your request. Your application has been received and is currently being reviewed.</p>
      ${detailsTable({
        Resource: resourceLabel,
        Status: "Pending Review",
        "Submitted At": new Date().toLocaleString(),
      })}
      ${infoCard(
        `<p style="margin:0 0 8px;color:#1f2937;font-size:13px;font-weight:600;">What happens next?</p>
         <ul style="margin:8px 0 0;padding-left:20px;color:#64748b;font-size:13px;line-height:1.8;">
           <li>An administrator will review your request</li>
           <li>If approved, you will receive another email with a download link</li>
           <li>Please remain reachable on <strong>${trimmedEmail}</strong> for updates</li>
         </ul>`,
        "#f59e0b"
      )}
      <p style="margin:22px 0 0;color:#94a3b8;font-size:12px;line-height:1.6;">If you did not make this request, you can safely ignore this email.</p>
    `
  );

  await sendEmail(
    trimmedEmail,
    `Your ${data.requestType} Request Has Been Received`,
    `Your request for ${resourceLabel} has been received and is pending approval. Please stay connected to your email for updates.`,
    visitorHtml
  ).catch((err) => console.error("Failed to email visitor confirmation:", err));

  const approverEmails = await getApproverEmails();

  if (approverEmails.length > 0) {
    const approverHtml = emailShell(
      "New Download Request",
      "Action required",
      `
        <p style="margin:0 0 16px;">Hello,</p>
        <p style="margin:0 0 16px;color:#475569;">A new download request has been submitted and is awaiting your review.</p>
        ${detailsTable({
          "Request Type": data.requestType,
          Resource: resourceLabel,
          "Requester Name": trimmedName,
          "Requester Email": trimmedEmail,
          Reason: trimmedReason,
          "Requested At": new Date().toLocaleString(),
        })}
        ${actionButton(
          `${process.env.ADMIN_FRONTEND_URL}/dashboard/download-requests`,
          "Review Request"
        )}
      `
    );

    await Promise.all(
      approverEmails.map((email) =>
        sendEmail(
          email,
          `Download Request: ${data.requestType} — ${trimmedName}`,
          `New ${data.requestType} download request from ${trimmedName} <${trimmedEmail}>. Reason: ${trimmedReason}`,
          approverHtml
        ).catch((err) => console.error(`Failed to notify approver ${email}:`, err))
      )
    );
  }

  await logActivity(
    "visitor",
    trimmedEmail,
    "REQUEST_DOWNLOAD",
    `Requested download: ${data.requestType} (target: ${normalizedTargetId ?? "N/A"}) — ${trimmedName}`,
    ipAddress
  );

  return newRequest;
};

export const getAllDownloadRequestsService = async () => {
  return db.query.downloadRequests.findMany({
    orderBy: desc(downloadRequests.createdAt),
  });
};

export const getDownloadRequestByIdService = async (id: number) => {
  const found = await db.query.downloadRequests.findFirst({
    where: eq(downloadRequests.id, id),
  });
  if (!found) throw new Error("Download request not found");
  return found;
};

export const approveDownloadRequestService = async (
  id: number,
  adminId: number,
  ipAddress: string
) => {
  const request = await db.query.downloadRequests.findFirst({
    where: eq(downloadRequests.id, id),
  });
  if (!request) throw new Error("Download request not found");
  if (request.status !== "PENDING") throw new Error(`Request is already ${request.status}`);

  await resolveFileUrl(request.requestType, request.targetId ?? null);

  const token = crypto.randomBytes(32).toString("hex");

  const [updated] = await db
    .update(downloadRequests)
    .set({ status: "APPROVED", token, updatedAt: new Date() })
    .where(eq(downloadRequests.id, id))
    .returning();

  const downloadLink = `${process.env.PUBLIC_FRONTEND_URL}/api/download-requests/download/${token}`;
  const resourceLabel = await resolveResourceLabel(
    request.requestType,
    request.targetId ?? null
  );

  const requesterHtml = emailShell(
    "Your Download Is Approved",
    "You can now download the file",
    `
      <p style="margin:0 0 16px;">Hello <strong style="color:#0f9d58;">${request.requesterName || "there"}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Great news! Your download request has been <strong style="color:#0f9d58;">approved</strong>. Click the button below to download your file.</p>
      ${detailsTable({
        Resource: resourceLabel,
        Status: "Approved",
        "Approved At": new Date().toLocaleString(),
      })}
      ${actionButton(downloadLink, "Download Now")}
      ${infoCard(
        `<p style="margin:0 0 8px;color:#1f2937;font-size:13px;font-weight:600;">Backup link:</p>
         <p style="margin:0;word-break:break-all;color:#64748b;font-size:12px;">${downloadLink}</p>`,
        "#0f9d58"
      )}
      ${infoCard(
        `<p style="margin:0;color:#64748b;font-size:13px;"><strong>Note:</strong> This link can only be used once. Please save the file after downloading.</p>`,
        "#f59e0b"
      )}
    `
  );

  await sendEmail(
    request.requesterEmail,
    `Your ${request.requestType} Download Is Approved`,
    `Your request has been approved. Download here: ${downloadLink}`,
    requesterHtml
  ).catch((err) => console.error("Failed to email download link:", err));

  const approvedBy = await resolveApproverLabel(adminId);
  const superEmail = await getSuperAdminEmail();

  if (superEmail) {
    const superHtml = emailShell(
      "Download Request Approved",
      "Approval recorded",
      `
        <p style="margin:0 0 16px;">Hello <strong style="color:#0f9d58;">${superAdminName()}</strong>,</p>
        <p style="margin:0 0 16px;color:#475569;">A download request has just been approved and the download link has been sent to the requester.</p>
        ${detailsTable({
          "Request ID": `#${id}`,
          Resource: resourceLabel,
          "Requester Name": request.requesterName || "N/A",
          "Requester Email": request.requesterEmail,
          Reason: request.reason || "N/A",
          "Approved By": approvedBy,
          "Approved At": new Date().toLocaleString(),
        })}
      `
    );

    await sendEmail(
      superEmail,
      `Download Approved — ${request.requestType}`,
      `Request #${id} for ${request.requesterEmail} was approved by ${approvedBy}`,
      superHtml
    ).catch((err) => console.error("Failed to notify super admin of approval:", err));
  }

  await logActivity(
    "admin",
    adminId.toString(),
    "APPROVE_DOWNLOAD",
    `Approved download request #${id} (${request.requestType}) for ${request.requesterEmail}`,
    ipAddress
  );

  return updated;
};

export const rejectDownloadRequestService = async (
  id: number,
  adminId: number,
  ipAddress: string
) => {
  const request = await db.query.downloadRequests.findFirst({
    where: eq(downloadRequests.id, id),
  });
  if (!request) throw new Error("Download request not found");
  if (request.status !== "PENDING") throw new Error(`Request is already ${request.status}`);

  const [updated] = await db
    .update(downloadRequests)
    .set({ status: "REJECTED", updatedAt: new Date() })
    .where(eq(downloadRequests.id, id))
    .returning();

  const resourceLabel = await resolveResourceLabel(
    request.requestType,
    request.targetId ?? null
  );

  const requesterHtml = emailShell(
    "Your Download Request Was Declined",
    "Request not approved",
    `
      <p style="margin:0 0 16px;">Hello <strong style="color:#0f9d58;">${request.requesterName || "there"}</strong>,</p>
      <p style="margin:0 0 16px;color:#475569;">Unfortunately, your download request was not approved at this time.</p>
      ${detailsTable({
        Resource: resourceLabel,
        Status: "Declined",
        "Reviewed At": new Date().toLocaleString(),
      })}
      ${infoCard(
        `<p style="margin:0;color:#64748b;font-size:13px;">If you believe this was a mistake, please contact Emmanuel directly.</p>`,
        "#ef4444"
      )}
    `
  );

  await sendEmail(
    request.requesterEmail,
    `Your ${request.requestType} Download Request Was Declined`,
    `Your request for ${request.requestType} was declined.`,
    requesterHtml
  ).catch((err) => console.error("Failed to email rejection:", err));

  const rejectedBy = await resolveApproverLabel(adminId);
  const superEmail = await getSuperAdminEmail();

  if (superEmail) {
    const superHtml = emailShell(
      "Download Request Declined",
      "Rejection recorded",
      `
        <p style="margin:0 0 16px;">Hello <strong style="color:#0f9d58;">${superAdminName()}</strong>,</p>
        <p style="margin:0 0 16px;color:#475569;">A download request has been declined.</p>
        ${detailsTable({
          "Request ID": `#${id}`,
          Resource: resourceLabel,
          "Requester Name": request.requesterName || "N/A",
          "Requester Email": request.requesterEmail,
          Reason: request.reason || "N/A",
          "Declined By": rejectedBy,
          "Declined At": new Date().toLocaleString(),
        })}
      `
    );

    await sendEmail(
      superEmail,
      `Download Declined — ${request.requestType}`,
      `Request #${id} for ${request.requesterEmail} was declined by ${rejectedBy}`,
      superHtml
    ).catch((err) => console.error("Failed to notify super admin of rejection:", err));
  }

  await logActivity(
    "admin",
    adminId.toString(),
    "REJECT_DOWNLOAD",
    `Rejected download request #${id} (${request.requestType}) for ${request.requesterEmail}`,
    ipAddress
  );

  return updated;
};

export const downloadByTokenService = async (token: string, ipAddress: string) => {
  const request = await db.query.downloadRequests.findFirst({
    where: eq(downloadRequests.token, token),
  });

  if (!request) throw new Error("Invalid or unknown download token");
  if (request.status !== "APPROVED") {
    throw new Error(`Request is ${request.status}, not available for download`);
  }

  const fileUrl = await resolveFileUrl(request.requestType, request.targetId ?? null);
  const resourceLabel = await resolveResourceLabel(
    request.requestType,
    request.targetId ?? null
  );

  await db
    .update(downloadRequests)
    .set({ status: "USED", updatedAt: new Date() })
    .where(eq(downloadRequests.id, request.id));

  await logActivity(
    "visitor",
    request.requesterEmail,
    "DOWNLOAD_FILE",
    `Downloaded ${request.requestType} via token`,
    ipAddress
  );

  const superEmail = await getSuperAdminEmail();
  if (superEmail) {
    const superHtml = emailShell(
      "File Downloaded by Visitor",
      "Download completed",
      `
        <p style="margin:0 0 16px;">Hello <strong style="color:#0f9d58;">${superAdminName()}</strong>,</p>
        <p style="margin:0 0 16px;color:#475569;">A visitor has completed the download of an approved file.</p>
        ${detailsTable({
          "Request ID": `#${request.id}`,
          Resource: resourceLabel,
          "Requester Name": request.requesterName || "N/A",
          "Requester Email": request.requesterEmail,
          "Downloaded At": new Date().toLocaleString(),
        })}
      `
    );

    await sendEmail(
      superEmail,
      `File Downloaded — ${request.requestType}`,
      `${request.requesterEmail} downloaded ${resourceLabel}`,
      superHtml
    ).catch((err) => console.error("Failed to notify super admin of download:", err));
  }

  return { fileUrl, requestType: request.requestType };
};

export const deleteDownloadRequestService = async (
  id: number,
  adminId: number,
  ipAddress: string
) => {
  const existing = await db.query.downloadRequests.findFirst({
    where: eq(downloadRequests.id, id),
  });
  if (!existing) throw new Error("Download request not found");

  await db.delete(downloadRequests).where(eq(downloadRequests.id, id));

  await logActivity(
    "admin",
    adminId.toString(),
    "DELETE_DOWNLOAD_REQUEST",
    `Deleted download request #${id} (${existing.requestType})`,
    ipAddress
  );

  return { deleted: true, id };
};

export const superAdminDirectDownloadService = async (
  requestType: string,
  targetId: number | null,
  adminId: number,
  ipAddress: string
) => {
  const normalizedType = String(requestType).toUpperCase();

  if (!VALID_REQUEST_TYPES.includes(normalizedType)) {
    throw new Error(`requestType must be one of: ${VALID_REQUEST_TYPES.join(", ")}`);
  }

  if (normalizedType === "CERTIFICATION" && !targetId) {
    throw new Error("targetId is required for CERTIFICATION downloads");
  }

  const fileUrl = await resolveFileUrl(normalizedType, targetId);
  const resourceLabel = await resolveResourceLabel(normalizedType, targetId);

  await logActivity(
    "super_admin",
    adminId === 0 ? "env-super-admin" : adminId.toString(),
    "DIRECT_DOWNLOAD",
    `Super admin directly downloaded: ${resourceLabel}`,
    ipAddress
  );

  return { fileUrl, requestType: normalizedType, resourceLabel };
};