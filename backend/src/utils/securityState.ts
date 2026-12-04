export const failedAttempts = new Map<string, { count: number; lockUntil: number }>();
export const emailOtpStore = new Map<string, { code: string; expires: number }>();
export const whatsappOtpStore = new Map<string, { code: string; expires: number }>();
export const usedBackupCodes = new Set<string>();

export const recordFailedAttempt = (key: string) => {
  const current = failedAttempts.get(key) || { count: 0, lockUntil: 0 };
  current.count += 1;
  if (current.count >= 5) {
    current.lockUntil = Date.now() + 30 * 60 * 1000;
    current.count = 0;
  }
  failedAttempts.set(key, current);
};

export const clearFailedAttempts = (key: string) => {
  failedAttempts.delete(key);
};

export const isLocked = (key: string): boolean => {
  const record = failedAttempts.get(key);
  if (!record) return false;
  if (record.lockUntil > Date.now()) return true;
  if (record.lockUntil !== 0 && record.lockUntil <= Date.now()) {
    failedAttempts.delete(key);
    return false;
  }
  return false;
};