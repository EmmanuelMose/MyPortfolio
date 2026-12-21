import db from "../Drizzle/db.js";
import { setting, activityLogs } from "../Drizzle/schema.js";
import { eq, inArray } from "drizzle-orm";

const PUBLIC_SETTING_KEYS = ["super_admin_whatsapp", "site_title", "footer_copyright"];

const DEFAULT_SETTINGS: { key: string; value: string }[] = [
  { key: "downloads_enabled", value: "true" },
  { key: "max_admin_limit", value: "5" },
  { key: "site_title", value: "Emmanuel Guru Portfolio" },
  { key: "maintenance_mode", value: "false" },
];

export const ensureDefaultSettingsService = async () => {
  for (const item of DEFAULT_SETTINGS) {
    const existing = await db.query.setting.findFirst({
      where: eq(setting.settingKey, item.key),
    });
    if (!existing) {
      await db
        .insert(setting)
        .values({ settingKey: item.key, settingValue: item.value })
        .onConflictDoNothing();
    }
  }
};

export const getAllSettingsService = async () => {
  return await db.query.setting.findMany();
};

export const getPublicSettingsService = async () => {
  if (PUBLIC_SETTING_KEYS.length === 0) return [];
  return await db.query.setting.findMany({
    where: inArray(setting.settingKey, PUBLIC_SETTING_KEYS),
  });
};

export const getSettingByKeyService = async (key: string) => {
  const found = await db.query.setting.findFirst({
    where: eq(setting.settingKey, key),
  });
  if (!found) throw new Error(`Setting '${key}' not found`);
  return found;
};

export const upsertSettingService = async (
  key: string,
  value: string,
  adminId: number,
  ipAddress: string
) => {
  const existing = await db.query.setting.findFirst({
    where: eq(setting.settingKey, key),
  });

  const [result] = await db
    .insert(setting)
    .values({ settingKey: key, settingValue: value })
    .onConflictDoUpdate({
      target: setting.settingKey,
      set: { settingValue: value },
    })
    .returning();

  await db.insert(activityLogs).values({
    userType: "super_admin",
    userIdentifier: adminId.toString(),
    actionType: existing ? "UPDATE_SETTING" : "CREATE_SETTING",
    actionDetails: existing
      ? `Updated setting '${key}' from '${existing.settingValue}' to '${value}'`
      : `Created setting '${key}' with value '${value}'`,
    ipAddress,
  });

  return result;
};

export const bulkUpdateSettingsService = async (
  settings: { key: string; value: string }[],
  adminId: number,
  ipAddress: string
) => {
  if (!settings || settings.length === 0) return [];

  const results = [];

  for (const item of settings) {
    if (!item.key || item.value === undefined) continue;

    const [result] = await db
      .insert(setting)
      .values({ settingKey: item.key, settingValue: String(item.value) })
      .onConflictDoUpdate({
        target: setting.settingKey,
        set: { settingValue: String(item.value) },
      })
      .returning();

    results.push(result);
  }

  await db.insert(activityLogs).values({
    userType: "super_admin",
    userIdentifier: adminId.toString(),
    actionType: "BULK_UPDATE_SETTINGS",
    actionDetails: `Bulk updated ${results.length} settings: ${settings
      .map((s) => s.key)
      .join(", ")}`,
    ipAddress,
  });

  return results;
};

export const deleteSettingService = async (
  key: string,
  adminId: number,
  ipAddress: string
) => {
  const existing = await db.query.setting.findFirst({
    where: eq(setting.settingKey, key),
  });

  if (!existing) throw new Error(`Setting '${key}' not found`);

  await db.delete(setting).where(eq(setting.settingKey, key));

  await db.insert(activityLogs).values({
    userType: "super_admin",
    userIdentifier: adminId.toString(),
    actionType: "DELETE_SETTING",
    actionDetails: `Deleted setting '${key}' (was '${existing.settingValue}')`,
    ipAddress,
  });

  return { deleted: true, key };
};