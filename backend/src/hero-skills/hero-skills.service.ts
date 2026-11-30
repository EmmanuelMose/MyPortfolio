import db from "../Drizzle/db.js";
import { heroSkills, activityLogs } from "../Drizzle/schema.js";
import { eq, asc } from "drizzle-orm";

const renumberHeroSkills = async () => {
  const all = await db.query.heroSkills.findMany({
    orderBy: asc(heroSkills.displayOrder),
  });
  for (let i = 0; i < all.length; i++) {
    if (all[i].displayOrder !== i) {
      await db
        .update(heroSkills)
        .set({ displayOrder: i })
        .where(eq(heroSkills.id, all[i].id));
    }
  }
};

export const getAllHeroSkillsService = async () => {
  return db.query.heroSkills.findMany({
    orderBy: asc(heroSkills.displayOrder),
  });
};

export const createHeroSkillService = async (
  data: { title: string; displayOrder?: number; isActive?: boolean },
  adminId: number,
  ipAddress: string
) => {
  const [newSkill] = await db
    .insert(heroSkills)
    .values({
      title: data.title,
      displayOrder: data.displayOrder ?? 0,
      isActive: data.isActive ?? true,
    })
    .returning();

  await db.insert(activityLogs).values({
    userType: "admin",
    userIdentifier: adminId.toString(),
    actionType: "CREATE_HERO_SKILL",
    actionDetails: `Created hero skill: ${newSkill.title}`,
    ipAddress,
  });

  await renumberHeroSkills();

  return newSkill;
};

export const updateHeroSkillService = async (
  id: number,
  data: { title?: string; displayOrder?: number; isActive?: boolean },
  adminId: number,
  ipAddress: string
) => {
  const existingSkill = await db.query.heroSkills.findFirst({
    where: eq(heroSkills.id, id),
  });

  if (!existingSkill) throw new Error("Skill not found");

  const updates: Record<string, any> = { updatedAt: new Date() };
  if (data.title !== undefined) updates.title = data.title;
  if (data.displayOrder !== undefined) updates.displayOrder = data.displayOrder;
  if (data.isActive !== undefined) updates.isActive = data.isActive;

  const [updatedSkill] = await db
    .update(heroSkills)
    .set(updates)
    .where(eq(heroSkills.id, id))
    .returning();

  await db.insert(activityLogs).values({
    userType: "admin",
    userIdentifier: adminId.toString(),
    actionType: "UPDATE_HERO_SKILL",
    actionDetails: `Updated hero skill: ${existingSkill.title}`,
    ipAddress,
  });

  if (data.displayOrder !== undefined) {
    await renumberHeroSkills();
  }

  return updatedSkill;
};

export const deleteHeroSkillService = async (id: number, adminId: number, ipAddress: string) => {
  const existingSkill = await db.query.heroSkills.findFirst({
    where: eq(heroSkills.id, id),
  });

  if (!existingSkill) throw new Error("Skill not found");

  await db.delete(heroSkills).where(eq(heroSkills.id, id));

  await renumberHeroSkills();

  await db.insert(activityLogs).values({
    userType: "admin",
    userIdentifier: adminId.toString(),
    actionType: "DELETE_HERO_SKILL",
    actionDetails: `Deleted hero skill: ${existingSkill.title}`,
    ipAddress,
  });

  return { deleted: true, title: existingSkill.title };
};