import db from "../Drizzle/db.js";
import { certifications, activityLogs } from "../Drizzle/schema.js";
import { eq, asc } from "drizzle-orm";
import { deleteFromCloudinary, extractPublicId } from "../utils/cloudinaryUpload.js";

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
  } catch (e) {
    console.error("Failed to log activity:", e);
  }
};

export const getAllCertificationsService = async () => {
  return db.query.certifications.findMany({
    orderBy: asc(certifications.displayOrder),
  });
};

export const getFeaturedCertificationsService = async () => {
  return db.query.certifications.findMany({
    orderBy: asc(certifications.displayOrder),
    limit: 3,
  });
};

export const getCertificationByIdService = async (id: number) => {
  const cert = await db.query.certifications.findFirst({
    where: eq(certifications.id, id),
  });
  if (!cert) throw new Error("Certification not found");
  return cert;
};

export const createCertificationService = async (
  data: {
    title: string;
    issuer: string;
    description?: string | null;
    imageCloudinaryUrl?: string | null;
    imageUrl?: string | null;
    displayOrder?: number;
  },
  adminId: number,
  ipAddress: string
) => {
  const [newCert] = await db
    .insert(certifications)
    .values({
      title: data.title,
      issuer: data.issuer,
      description: data.description || null,
      imageCloudinaryUrl: data.imageCloudinaryUrl || null,
      imageUrl: data.imageUrl || null,
      displayOrder: data.displayOrder ?? 0,
    })
    .returning();

  await logActivity(
    "admin",
    adminId.toString(),
    "CREATE_CERTIFICATION",
    `Created certification: ${newCert.title}`,
    ipAddress
  );

  return newCert;
};

export const updateCertificationService = async (
  id: number,
  data: {
    title?: string;
    issuer?: string;
    description?: string | null;
    imageCloudinaryUrl?: string | null;
    imageUrl?: string | null;
    displayOrder?: number;
  },
  adminId: number,
  ipAddress: string
) => {
  const existingCert = await db.query.certifications.findFirst({
    where: eq(certifications.id, id),
  });
  if (!existingCert) throw new Error("Certification not found");

  if (
    data.imageCloudinaryUrl &&
    existingCert.imageCloudinaryUrl &&
    data.imageCloudinaryUrl !== existingCert.imageCloudinaryUrl
  ) {
    const publicId = extractPublicId(existingCert.imageCloudinaryUrl);
    if (publicId) await deleteFromCloudinary(publicId);
  }

  const updates: Record<string, any> = { updatedAt: new Date() };
  if (data.title !== undefined) updates.title = data.title;
  if (data.issuer !== undefined) updates.issuer = data.issuer;
  if (data.description !== undefined) updates.description = data.description;
  if (data.imageCloudinaryUrl !== undefined) updates.imageCloudinaryUrl = data.imageCloudinaryUrl;
  if (data.imageUrl !== undefined) updates.imageUrl = data.imageUrl;
  if (data.displayOrder !== undefined) updates.displayOrder = data.displayOrder;

  const [updatedCert] = await db
    .update(certifications)
    .set(updates)
    .where(eq(certifications.id, id))
    .returning();

  await logActivity(
    "admin",
    adminId.toString(),
    "UPDATE_CERTIFICATION",
    `Updated certification: ${existingCert.title}`,
    ipAddress
  );

  return updatedCert;
};

export const deleteCertificationService = async (id: number, adminId: number, ipAddress: string) => {
  const existingCert = await db.query.certifications.findFirst({
    where: eq(certifications.id, id),
  });
  if (!existingCert) throw new Error("Certification not found");

  if (existingCert.imageCloudinaryUrl) {
    const publicId = extractPublicId(existingCert.imageCloudinaryUrl);
    if (publicId) await deleteFromCloudinary(publicId);
  }

  await db.delete(certifications).where(eq(certifications.id, id));

  await logActivity(
    "admin",
    adminId.toString(),
    "DELETE_CERTIFICATION",
    `Deleted certification: ${existingCert.title}`,
    ipAddress
  );

  return { deleted: true, title: existingCert.title };
};