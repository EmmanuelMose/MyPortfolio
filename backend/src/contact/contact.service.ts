import db from "../Drizzle/db.js";
import {
  contact,
  contactMessages,
  activityLogs,
  setting,
  emailThreadMap,
} from "../Drizzle/schema.js";
import { eq, asc, desc, and } from "drizzle-orm";
import { sendEmail } from "../mailer/mailer.js";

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
              <p style="margin:0;color:#64748b;font-size:12px;line-height:1.5;">Emmanuel Guru Portfolio</p>
              <p style="margin:6px 0 0;color:#94a3b8;font-size:11px;">You can reply directly to this email to continue the conversation.</p>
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

const getSuperAdminEmail = async (): Promise<string | null> => {
  const row = await db.query.setting.findFirst({
    where: eq(setting.settingKey, "super_admin_email"),
  });
  return row?.settingValue || process.env.SUPER_ADMIN_EMAIL || null;
};

const getSuperAdminPhone = async (): Promise<string | null> => {
  const row = await db.query.setting.findFirst({
    where: eq(setting.settingKey, "super_admin_phone_number"),
  });
  return (
    row?.settingValue ||
    process.env.SUPER_ADMIN_PHONE_NUMBER ||
    process.env.SUPER_ADMIN_WHATSAPP ||
    null
  );
};

const resolveAdminLabel = async (adminId: number | null): Promise<string> => {
  if (adminId === null) return "Super Admin";
  if (adminId === 0) return "Super Admin";
  try {
    const admin = await db.query.registeredAdmins.findFirst({
      where: (r, { eq: eqFn }) => eqFn(r.id, adminId),
    });
    if (!admin) return `Admin #${adminId}`;
    return `${admin.firstName} ${admin.lastName} <${admin.email}>`;
  } catch {
    return `Admin #${adminId}`;
  }
};

const messageIdExists = async (messageId?: string | null): Promise<boolean> => {
  if (!messageId) return false;
  const row = await db.query.contactMessages.findFirst({
    where: eq(contactMessages.externalId, messageId),
  });
  return !!row;
};

const mapExists = async (messageId?: string | null): Promise<boolean> => {
  if (!messageId) return false;
  const row = await db.query.emailThreadMap.findFirst({
    where: eq(emailThreadMap.messageId, messageId),
  });
  return !!row;
};

const insertOutboundMessage = async (input: {
  contactId: number;
  fromAddress: string;
  toAddress: string;
  subject: string | null;
  body: string;
  messageId: string;
  sentByAdminId: number | null;
}) => {
  if (await messageIdExists(input.messageId)) return null;

  const [row] = await db
    .insert(contactMessages)
    .values({
      contactId: input.contactId,
      direction: "outbound",
      channel: "email",
      fromAddress: input.fromAddress,
      toAddress: input.toAddress,
      subject: input.subject,
      body: input.body,
      deliveryStatus: "sent",
      sentByAdminId: input.sentByAdminId,
      externalId: input.messageId,
    })
    .returning();

  await db
    .insert(emailThreadMap)
    .values({
      messageId: input.messageId,
      contactId: input.contactId,
    })
    .onConflictDoNothing();

  return row;
};

const insertInboundMessage = async (input: {
  contactId: number;
  fromAddress: string;
  toAddress: string;
  subject: string | null;
  body: string;
  messageId?: string | null;
}) => {
  if (input.messageId && (await messageIdExists(input.messageId))) return null;

  const [row] = await db
    .insert(contactMessages)
    .values({
      contactId: input.contactId,
      direction: "inbound",
      channel: "email",
      fromAddress: input.fromAddress,
      toAddress: input.toAddress,
      subject: input.subject,
      body: input.body,
      deliveryStatus: "received",
      sentByAdminId: null,
      externalId: input.messageId || null,
    })
    .returning();

  if (input.messageId) {
    await db
      .insert(emailThreadMap)
      .values({
        messageId: input.messageId,
        contactId: input.contactId,
      })
      .onConflictDoNothing();
  }

  await db
    .update(contact)
    .set({ status: "pending", resolvedAt: null, resolvedByAdminId: null })
    .where(eq(contact.id, input.contactId));

  return row;
};

export const createContactService = async (
  data: {
    name: string;
    email: string;
    phoneNumber: string;
    message: string;
    contactMethod: string;
  },
  ipAddress: string
) => {
  const [newContact] = await db
    .insert(contact)
    .values({
      name: data.name,
      email: data.email,
      phoneNumber: data.phoneNumber,
      message: data.message,
      contactMethod: data.contactMethod,
      status: "pending",
    })
    .returning();

  const superAdminEmail = await getSuperAdminEmail();

  await db.insert(contactMessages).values({
    contactId: newContact.id,
    direction: "inbound",
    channel: data.contactMethod === "whatsapp" ? "whatsapp" : "email",
    fromAddress: data.email,
    toAddress: superAdminEmail || process.env.EMAIL_USER || "",
    subject: `Initial contact from ${data.name}`,
    body: data.message,
    deliveryStatus: "received",
    sentByAdminId: null,
  });

  if (superAdminEmail) {
    const html = emailShell(
      "New Contact Message",
      "Someone reached out through your portfolio",
      `
        <p style="margin:0 0 16px;">Hello,</p>
        <p style="margin:0 0 16px;color:#475569;">A new contact message has arrived through your portfolio.</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:#f8fafc;border-radius:12px;overflow:hidden;margin:20px 0;">
          <tbody>
            <tr><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;width:40%;">Name</td><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;">${data.name}</td></tr>
            <tr><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;">Email</td><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;">${data.email}</td></tr>
            <tr><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;">Phone</td><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;">${data.phoneNumber}</td></tr>
            <tr><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;">Method</td><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;">${data.contactMethod}</td></tr>
            <tr><td style="padding:12px 16px;color:#64748b;font-size:13px;font-weight:600;">Message</td><td style="padding:12px 16px;color:#1f2937;font-size:13px;">${data.message}</td></tr>
          </tbody>
        </table>
        <p style="margin:0;color:#94a3b8;font-size:12px;">Log in to your admin dashboard to reply or mark this as solved.</p>
      `
    );

    try {
      const sent = await sendEmail(
        superAdminEmail,
        `New Contact Message from ${data.name}`,
        `New message from ${data.name} (${data.email}): ${data.message}`,
        html,
        { replyTo: data.email }
      );

      await db
        .insert(emailThreadMap)
        .values({
          messageId: sent.messageId,
          contactId: newContact.id,
        })
        .onConflictDoNothing();
    } catch (err: any) {
      console.error("Failed to send contact notification:", err.message);
    }
  }

  if (data.contactMethod === "whatsapp") {
    const superAdminPhone = await getSuperAdminPhone();
    if (superAdminPhone) {
      await db.insert(activityLogs).values({
        userType: "visitor",
        userIdentifier: data.email,
        actionType: "WHATSAPP_INTENT",
        actionDetails: `Visitor requested WhatsApp contact to ${superAdminPhone}`,
        ipAddress,
      });
    }
  }

  await db.insert(activityLogs).values({
    userType: "visitor",
    userIdentifier: data.email,
    actionType: "SUBMIT_CONTACT",
    actionDetails: `Contact form submitted by ${data.name} via ${data.contactMethod}`,
    ipAddress,
  });

  return newContact;
};

export const getAllContactsService = async () => {
  return await db.query.contact.findMany({
    orderBy: desc(contact.createdAt),
  });
};

export const getContactByIdService = async (id: number) => {
  const msg = await db.query.contact.findFirst({
    where: eq(contact.id, id),
  });
  if (!msg) throw new Error("Contact not found");
  return msg;
};

export const updateContactStatusService = async (
  id: number,
  status: "pending" | "solved",
  adminId: number,
  ipAddress: string
) => {
  const existing = await db.query.contact.findFirst({
    where: eq(contact.id, id),
  });
  if (!existing) throw new Error("Contact not found");

  const updates: Record<string, any> = { status };
  if (status === "solved") {
    updates.resolvedAt = new Date();
    updates.resolvedByAdminId = adminId === 0 ? null : adminId;
  } else {
    updates.resolvedAt = null;
    updates.resolvedByAdminId = null;
  }

  const [updated] = await db
    .update(contact)
    .set(updates)
    .where(eq(contact.id, id))
    .returning();

  await db.insert(activityLogs).values({
    userType: adminId === 0 ? "super_admin" : "admin",
    userIdentifier: adminId === 0 ? "env-super-admin" : adminId.toString(),
    actionType: "UPDATE_CONTACT_STATUS",
    actionDetails: `Marked contact #${id} as ${status}`,
    ipAddress,
  });

  return updated;
};

export const deleteContactService = async (
  id: number,
  adminId: number,
  ipAddress: string
) => {
  const existing = await db.query.contact.findFirst({
    where: eq(contact.id, id),
  });
  if (!existing) throw new Error("Contact not found");

  await db.delete(contact).where(eq(contact.id, id));

  await db.insert(activityLogs).values({
    userType: adminId === 0 ? "super_admin" : "admin",
    userIdentifier: adminId === 0 ? "env-super-admin" : adminId.toString(),
    actionType: "DELETE_CONTACT",
    actionDetails: `Deleted contact thread from ${existing.name} (${existing.email})`,
    ipAddress,
  });

  return { deleted: true };
};

export const getContactThreadService = async (contactId: number) => {
  const parent = await db.query.contact.findFirst({
    where: eq(contact.id, contactId),
  });
  if (!parent) throw new Error("Contact not found");

  const messages = await db.query.contactMessages.findMany({
    where: eq(contactMessages.contactId, contactId),
    orderBy: asc(contactMessages.createdAt),
  });

  return { contact: parent, messages };
};

export const replyToContactService = async (
  contactId: number,
  data: { subject?: string; body: string },
  adminId: number,
  ipAddress: string
) => {
  const parent = await db.query.contact.findFirst({
    where: eq(contact.id, contactId),
  });
  if (!parent) throw new Error("Contact not found");

  if (parent.status === "solved") {
    throw new Error("This conversation is resolved. Reopen it before replying.");
  }

  const subject = data.subject || `Re: Your message to Emmanuel Guru`;

  const latestMapped = await db.query.emailThreadMap.findFirst({
    where: eq(emailThreadMap.contactId, contactId),
    orderBy: desc(emailThreadMap.createdAt),
  });
  const inReplyTo = latestMapped?.messageId;
  const references = latestMapped?.messageId;

  const html = emailShell(
    "Reply from Emmanuel Guru",
    "You have a new reply",
    `
      <p style="margin:0 0 16px;">Hi <strong style="color:#0f9d58;">${parent.name}</strong>,</p>
      <div style="background:#f8fafc;border-left:4px solid #0f9d58;border-radius:10px;padding:20px 24px;margin:20px 0;white-space:pre-line;color:#1f2937;font-size:14px;line-height:1.7;">${data.body}</div>
      <p style="margin:16px 0 0;color:#94a3b8;font-size:12px;">You can reply directly to this email — your reply will appear in the conversation thread.</p>
    `
  );

  let sent: { messageId: string };
  try {
    sent = await sendEmail(parent.email, subject, data.body, html, {
      inReplyTo,
      references,
      replyTo: parent.email,
    });
  } catch {
    throw new Error("Failed to send email. Please try again.");
  }

  const inserted = await insertOutboundMessage({
    contactId,
    fromAddress: process.env.EMAIL_USER || "",
    toAddress: parent.email,
    subject,
    body: data.body,
    messageId: sent.messageId,
    sentByAdminId: adminId === 0 ? null : adminId,
  });

  await db.insert(activityLogs).values({
    userType: adminId === 0 ? "super_admin" : "admin",
    userIdentifier: adminId === 0 ? "env-super-admin" : adminId.toString(),
    actionType: "REPLY_CONTACT",
    actionDetails: `Replied to ${parent.email} on contact #${contactId}`,
    ipAddress,
  });

  if (adminId !== 0) {
    const superAdminEmail = await getSuperAdminEmail();
    if (superAdminEmail) {
      const adminLabel = await resolveAdminLabel(adminId);
      const notifyHtml = emailShell(
        "Admin Replied to a Contact",
        "Reply notification",
        `
          <p style="margin:0 0 16px;">Hello <strong style="color:#0f9d58;">${
            process.env.SUPER_ADMIN_FIRST_NAME || "Super"
          } ${process.env.SUPER_ADMIN_LAST_NAME || "Admin"}</strong>,</p>
          <p style="margin:0 0 16px;color:#475569;">An administrator replied to a contact message sent to you.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:#f8fafc;border-radius:12px;overflow:hidden;margin:20px 0;">
            <tbody>
              <tr><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;width:40%;">Contact</td><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;">${parent.name} &lt;${parent.email}&gt;</td></tr>
              <tr><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;">Replied By</td><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;">${adminLabel}</td></tr>
              <tr><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#64748b;font-size:13px;font-weight:600;">Subject</td><td style="padding:12px 16px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:13px;">${subject}</td></tr>
              <tr><td style="padding:12px 16px;color:#64748b;font-size:13px;font-weight:600;">Reply</td><td style="padding:12px 16px;color:#1f2937;font-size:13px;white-space:pre-line;">${data.body}</td></tr>
            </tbody>
          </table>
          <p style="margin:0;color:#94a3b8;font-size:12px;">Log in to your admin dashboard to review the conversation thread.</p>
        `
      );

      await sendEmail(
        superAdminEmail,
        `Admin replied to ${parent.name} — Contact #${contactId}`,
        `${adminLabel} replied to ${parent.email}: ${data.body}`,
        notifyHtml,
        { replyTo: parent.email }
      ).catch((err) => console.error("Failed to notify super admin of admin reply:", err));
    }
  }

  return inserted;
};

export const deleteContactMessageService = async (
  messageId: number,
  adminId: number,
  ipAddress: string
) => {
  if (adminId !== 0) {
    throw new Error("Only the Super Admin can delete individual messages");
  }

  const existing = await db.query.contactMessages.findFirst({
    where: eq(contactMessages.id, messageId),
  });
  if (!existing) throw new Error("Message not found");

  await db.delete(contactMessages).where(eq(contactMessages.id, messageId));

  await db.insert(activityLogs).values({
    userType: "super_admin",
    userIdentifier: "env-super-admin",
    actionType: "DELETE_CONTACT_MESSAGE",
    actionDetails: `Deleted message #${messageId} from contact #${existing.contactId}`,
    ipAddress,
  });

  return { deleted: true };
};

export const processInboundEmailService = async (input: {
  fromAddress: string;
  toAddress: string;
  subject: string;
  body: string;
  inReplyTo?: string;
  references?: string[];
  messageId?: string;
}) => {
  const selfEmail = (process.env.EMAIL_USER || "").toLowerCase();
  const from = input.fromAddress.toLowerCase();
  const to = input.toAddress.toLowerCase();
  const isOutboundFromAdmin = from === selfEmail && to !== selfEmail;

  if (input.messageId && (await messageIdExists(input.messageId))) {
    return null;
  }

  let matchedContactId: number | null = null;

  if (input.inReplyTo) {
    const row = await db.query.emailThreadMap.findFirst({
      where: eq(emailThreadMap.messageId, input.inReplyTo),
    });
    if (row) matchedContactId = row.contactId;
  }

  if (!matchedContactId && input.references && input.references.length > 0) {
    for (const ref of [...input.references].reverse()) {
      const row = await db.query.emailThreadMap.findFirst({
        where: eq(emailThreadMap.messageId, ref),
      });
      if (row) {
        matchedContactId = row.contactId;
        break;
      }
    }
  }

  if (!matchedContactId) {
    const counterpartEmail = isOutboundFromAdmin ? to : from;
    const pendingParent = await db.query.contact.findFirst({
      where: and(
        eq(contact.email, counterpartEmail),
        eq(contact.status, "pending")
      ),
      orderBy: desc(contact.createdAt),
    });
    if (pendingParent) matchedContactId = pendingParent.id;
  }

  if (!matchedContactId) {
    const counterpartEmail = isOutboundFromAdmin ? to : from;
    const anyParent = await db.query.contact.findFirst({
      where: eq(contact.email, counterpartEmail),
      orderBy: desc(contact.createdAt),
    });
    if (anyParent) matchedContactId = anyParent.id;
  }

  if (!matchedContactId) {
    console.warn(
      `Inbound email could not be matched to a contact: from=${from} to=${to}`
    );
    return null;
  }

  if (isOutboundFromAdmin) {
    await insertOutboundMessage({
      contactId: matchedContactId,
      fromAddress: from,
      toAddress: to,
      subject: input.subject || null,
      body: input.body,
      messageId: input.messageId || `<imap-${Date.now()}@local>`,
      sentByAdminId: null,
    });

    await db.insert(activityLogs).values({
      userType: "super_admin",
      userIdentifier: "env-super-admin",
      actionType: "INBOUND_EMAIL_ADMIN_REPLY",
      actionDetails: `Admin email reply added to contact #${matchedContactId}`,
      ipAddress: "imap",
    });
  } else {
    await insertInboundMessage({
      contactId: matchedContactId,
      fromAddress: from,
      toAddress: to,
      subject: input.subject || null,
      body: input.body,
      messageId: input.messageId || null,
    });

    await db.insert(activityLogs).values({
      userType: "visitor",
      userIdentifier: input.fromAddress,
      actionType: "INBOUND_EMAIL_VISITOR_REPLY",
      actionDetails: `Visitor email reply added to contact #${matchedContactId}`,
      ipAddress: "imap",
    });
  }

  return { matchedContactId, isOutboundFromAdmin };
};