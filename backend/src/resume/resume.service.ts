import db from "../Drizzle/db.js";
import { resume, activityLogs } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";
import { deleteFromCloudinary, extractPublicId } from "../utils/cloudinaryUpload.js";

export const getResumeService = async () => {
  const found = await db.query.resume.findFirst();
  if (!found) throw new Error("Resume not found");
  return found;
};

export const createResumeService = async (
  data: {
    fileCloudinaryUrl?: string | null;
    fileUrl?: string | null;
    isActive?: boolean;
  },
  adminId: number,
  ipAddress: string
) => {
  const existing = await db.query.resume.findFirst();
  if (existing) {
    throw new Error("Resume already exists. Please use the update endpoint.");
  }

  const [newResume] = await db
    .insert(resume)
    .values({
      fileCloudinaryUrl: data.fileCloudinaryUrl || "",
      fileUrl: data.fileUrl || "",
      isActive: data.isActive ?? true,
    })
    .returning();

  await db.insert(activityLogs).values({
    userType: "admin",
    userIdentifier: adminId.toString(),
    actionType: "CREATE_RESUME",
    actionDetails: `Created resume record${
      data.fileCloudinaryUrl ? " (uploaded file)" : data.fileUrl ? " (external URL)" : ""
    }`,
    ipAddress,
  });

  return newResume;
};

export const updateResumeService = async (
  data: {
    fileCloudinaryUrl?: string | null;
    fileUrl?: string | null;
    isActive?: boolean;
  },
  adminId: number,
  ipAddress: string
) => {
  const existing = await db.query.resume.findFirst();
  if (!existing) throw new Error("Resume not found. Please create one first.");

  if (
    data.fileCloudinaryUrl &&
    existing.fileCloudinaryUrl &&
    data.fileCloudinaryUrl !== existing.fileCloudinaryUrl
  ) {
    const publicId = extractPublicId(existing.fileCloudinaryUrl);
    if (publicId) {
      try {
        await deleteFromCloudinary(publicId);
      } catch (e: any) {
        console.error("Failed to delete old resume from Cloudinary:", e.message);
      }
    }
  }

  const updates: Record<string, any> = { updatedAt: new Date() };

  if (data.fileCloudinaryUrl !== undefined) {
    updates.fileCloudinaryUrl = data.fileCloudinaryUrl;
    if (data.fileUrl === undefined) updates.fileUrl = "";
  }
  if (data.fileUrl !== undefined) updates.fileUrl = data.fileUrl ?? "";
  if (data.isActive !== undefined) updates.isActive = data.isActive;

  const [updated] = await db
    .update(resume)
    .set(updates)
    .where(eq(resume.id, existing.id))
    .returning();

  const changes: string[] = [];
  if (data.fileCloudinaryUrl !== undefined) changes.push("replaced file");
  if (data.fileUrl !== undefined) changes.push("changed fileUrl");
  if (data.isActive !== undefined) changes.push(`isActive=${data.isActive}`);

  await db.insert(activityLogs).values({
    userType: "admin",
    userIdentifier: adminId.toString(),
    actionType: "UPDATE_RESUME",
    actionDetails: `Updated resume: ${changes.join(", ") || "no-op"}`,
    ipAddress,
  });

  return updated;
};

export const deleteResumeService = async (adminId: number, ipAddress: string) => {
  const existing = await db.query.resume.findFirst();
  if (!existing) throw new Error("Resume not found");

  if (existing.fileCloudinaryUrl) {
    const publicId = extractPublicId(existing.fileCloudinaryUrl);
    if (publicId) {
      try {
        await deleteFromCloudinary(publicId);
      } catch (e: any) {
        console.error("Failed to delete resume from Cloudinary:", e.message);
      }
    }
  }

  await db.delete(resume).where(eq(resume.id, existing.id));

  await db.insert(activityLogs).values({
    userType: "admin",
    userIdentifier: adminId.toString(),
    actionType: "DELETE_RESUME",
    actionDetails: "Deleted resume record",
    ipAddress,
  });

  return { deleted: true };
};