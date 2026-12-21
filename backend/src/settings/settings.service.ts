import db from "../Drizzle/db.js";
import { setting, activityLogs } from "../Drizzle/schema.js";
import { eq, inArray } from "drizzle-orm";

const PUBLIC_SETTING_KEYS = [
  "super_admin_whatsapp",
  "super_admin_phone_number",
  "super_admin_email",
  "contact_email",
  "contact_phone",
  "site_title",
  "footer_copyright",
];

const DEFAULT_SETTINGS: { key: string; value: string }[] = [
  { key: "downloads_enabled", value: "true" },
  { key: "max_admin_limit", value: "5" },
  { key: "site_title", value: "Emmanuel Guru Portfolio" },
  { key: "maintenance_mode", value: "false" },
];

const envFallback = (key: string): string | null => {
  switch (key) {
    case "super_admin_phone_number":
      return process.env.SUPER_ADMIN_PHONE_NUMBER || process.env.SUPER_ADMIN_WHATSAPP || null;
    case "super_admin_whatsapp":
      return process.env.SUPER_ADMIN_WHATSAPP || process.env.SUPER_ADMIN_PHONE_NUMBER || null;
    case "super_admin_email":
      return process.env.SUPER_ADMIN_EMAIL || null;
    default:
      return null;
  }
};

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

  const envPhone =
    process.env.SUPER_ADMIN_PHONE_NUMBER || process.env.SUPER_ADMIN_WHATSAPP || null;
  const envEmail = process.env.SUPER_ADMIN_EMAIL || null;

  if (envPhone) {
    const existing = await db.query.setting.findFirst({
      where: eq(setting.settingKey, "super_admin_phone_number"),
    });
    if (!existing) {
      await db
        .insert(setting)
        .values({ settingKey: "super_admin_phone_number", settingValue: envPhone })
        .onConflictDoNothing();
    }
  }

  if (envEmail) {
    const existing = await db.query.setting.findFirst({
      where: eq(setting.settingKey, "super_admin_email"),
    });
    if (!existing) {
      await db
        .insert(setting)
        .values({ settingKey: "super_admin_email", settingValue: envEmail })
        .onConflictDoNothing();
    }
  }
};

export const getAllSettingsService = async () => {
  const rows = await db.query.setting.findMany();
  const map = new Map(rows.map((r) => [r.settingKey, r]));
  for (const key of ["super_admin_phone_number", "super_admin_whatsapp", "super_admin_email"]) {
    if (!map.has(key)) {
      const fallback = envFallback(key);
      if (fallback) {
        map.set(key, { id: -1, settingKey: key, settingValue: fallback } as any);
      }
    }
  }
  return Array.from(map.values());
};

export const getPublicSettingsService = async () => {
  if (PUBLIC_SETTING_KEYS.length === 0) return [];
  const rows = await db.query.setting.findMany({
    where: inArray(setting.settingKey, PUBLIC_SETTING_KEYS),
  });
  const map = new Map(rows.map((r) => [r.settingKey, r]));
  for (const key of PUBLIC_SETTING_KEYS) {
    if (!map.has(key)) {
      const fallback = envFallback(key);
      if (fallback) {
        map.set(key, { id: -1, settingKey: key, settingValue: fallback } as any);
      }
    }
  }
  return Array.from(map.values());
};

export const getSettingByKeyService = async (key: string) => {
  const found = await db.query.setting.findFirst({
    where: eq(setting.settingKey, key),
  });
  if (found) return found;
  const fallback = envFallback(key);
  if (fallback) return { id: -1, settingKey: key, settingValue: fallback };
  throw new Error(`Setting '${key}' not found`);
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