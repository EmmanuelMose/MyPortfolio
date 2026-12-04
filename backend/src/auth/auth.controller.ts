import { Request, Response } from "express";
import {
  registerService,
  loginService,
  forgotPasswordService,
  verifyResetCodeService,
  resetPasswordService,
  getMeService,
  verifyAccountService,
  verifySuperAdminTotpService,
  sendSuperAdminEmailOtpService,
  sendSuperAdminWhatsAppOtpService,
  verifySuperAdminOtpService,
  generateSuperAdminTotpSecretService,
  verifySuperAdminTotpSetupService,
  loginSuperAdminWithTotpOnlyService,
  sendOtpForTotpLoginService,
  verifyOtpForTotpLoginService,
} from "./auth.service.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  recordFailedAttempt,
  clearFailedAttempts,
  isLocked,
} from "../utils/securityState.js";

export const registerController = async (req: Request, res: Response) => {
  try {
    const { email, password, firstName, middleName, lastName, phoneNumber } = req.body;

    if (!email || !password || !firstName || !lastName || !phoneNumber) {
      return res.status(400).json({
        success: false,
        message: "email, password, firstName, lastName, and phoneNumber are required",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address" });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
    }

    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must include uppercase, lowercase, and a number",
      });
    }

    const phoneRegex = /^[+\d][\d\s\-().]{6,}$/;
    if (!phoneRegex.test(phoneNumber)) {
      return res.status(400).json({ success: false, message: "Enter a valid phone number" });
    }

    const result = await registerService({
      email,
      password,
      firstName,
      middleName,
      lastName,
      phoneNumber,
      ipAddress: req.ip || "unknown",
    });

    res.status(201).json({
      success: true,
      data: result,
      message: "Registration received. Check your email for a verification code.",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Registration failed" });
  }
};

export const verifyAccountController = async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ success: false, message: "email and code are required" });
    }

    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, message: "Verification code must be 6 digits" });
    }

    await verifyAccountService(email, code);
    res.json({ success: true, message: "Account verified successfully. You can now sign in." });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Verification failed" });
  }
};

export const loginController = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "email and password are required" });
    }

    const key = String(email).trim().toLowerCase();

    if (isLocked(key)) {
      return res.status(429).json({
        success: false,
        message: "Too many failed attempts. Account locked. Try again later.",
      });
    }

    try {
      const data = await loginService(email, password, req.ip || "unknown");
      clearFailedAttempts(key);
      return res.json({ success: true, ...data });
    } catch (error: any) {
      const msg = error.message || "Login failed";
      if (msg === "Invalid credentials") {
        recordFailedAttempt(key);
      }
      return res.status(400).json({ success: false, message: msg });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Login failed" });
  }
};

export const loginTotpOnlyController = async (req: Request, res: Response) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({ success: false, message: "code is required" });
    }

    if (isLocked("super_admin")) {
      return res.status(429).json({
        success: false,
        message: "Too many failed attempts. Account locked. Try again later.",
      });
    }

    try {
      const data = await loginSuperAdminWithTotpOnlyService(code, req.ip || "unknown");
      clearFailedAttempts("super_admin");
      return res.json({ success: true, ...data });
    } catch (error: any) {
      const msg = error.message || "Verification failed";
      recordFailedAttempt("super_admin");
      return res.status(400).json({ success: false, message: msg });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Verification failed" });
  }
};

export const sendOtpForTotpLoginController = async (req: Request, res: Response) => {
  try {
    const { tempToken, channel } = req.body;
    if (!tempToken || !["email", "whatsapp"].includes(channel)) {
      return res.status(400).json({
        success: false,
        message: "tempToken and channel (email|whatsapp) are required",
      });
    }
    const data = await sendOtpForTotpLoginService(tempToken, channel, req.ip || "unknown");
    return res.json({ success: true, ...data });
  } catch (error: any) {
    return res.status(400).json({ success: false, message: error.message || "Failed to send OTP" });
  }
};

export const verifyOtpForTotpLoginController = async (req: Request, res: Response) => {
  try {
    const { tempToken, code, channel } = req.body;
    if (!tempToken || !code || !["email", "whatsapp"].includes(channel)) {
      return res.status(400).json({
        success: false,
        message: "tempToken, code, and channel are required",
      });
    }
    if (isLocked("super_admin")) {
      return res.status(429).json({
        success: false,
        message: "Too many failed attempts. Try again later.",
      });
    }
    try {
      const data = await verifyOtpForTotpLoginService(
        tempToken,
        code,
        channel,
        req.ip || "unknown"
      );
      clearFailedAttempts("super_admin");
      return res.json({ success: true, ...data });
    } catch (error: any) {
      recordFailedAttempt("super_admin");
      return res.status(400).json({ success: false, message: error.message || "Invalid OTP" });
    }
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Verification failed" });
  }
};

export const verifyTotpController = async (req: Request, res: Response) => {
  try {
    const { tempToken, code } = req.body;

    if (!tempToken || !code) {
      return res.status(400).json({ success: false, message: "tempToken and code are required" });
    }

    try {
      const data = await verifySuperAdminTotpService(tempToken, code, req.ip || "unknown");
      clearFailedAttempts("super_admin");
      return res.json({ success: true, ...data });
    } catch (error: any) {
      const msg = error.message || "Verification failed";
      if (msg === "Invalid code") recordFailedAttempt("super_admin");
      return res.status(400).json({ success: false, message: msg });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Verification failed" });
  }
};

export const sendEmailOtpController = async (req: Request, res: Response) => {
  try {
    const { tempToken } = req.body;
    if (!tempToken) {
      return res.status(400).json({ success: false, message: "tempToken is required" });
    }

    const data = await sendSuperAdminEmailOtpService(tempToken, req.ip || "unknown");
    return res.json({ success: true, ...data });
  } catch (error: any) {
    return res.status(400).json({ success: false, message: error.message || "Failed to send OTP" });
  }
};

export const sendWhatsAppOtpController = async (req: Request, res: Response) => {
  try {
    const { tempToken } = req.body;
    if (!tempToken) {
      return res.status(400).json({ success: false, message: "tempToken is required" });
    }

    const data = await sendSuperAdminWhatsAppOtpService(tempToken, req.ip || "unknown");
    return res.json({ success: true, ...data });
  } catch (error: any) {
    return res.status(400).json({ success: false, message: error.message || "Failed to send OTP" });
  }
};

export const verifyOtpController = async (req: Request, res: Response) => {
  try {
    const { tempToken, code, channel } = req.body;

    if (!tempToken || !code || !["email", "whatsapp"].includes(channel)) {
      return res.status(400).json({
        success: false,
        message: "tempToken, code, and channel are required",
      });
    }

    try {
      const data = await verifySuperAdminOtpService(
        tempToken,
        code,
        channel,
        req.ip || "unknown"
      );
      clearFailedAttempts("super_admin");
      return res.json({ success: true, ...data });
    } catch (error: any) {
      const msg = error.message || "Verification failed";
      if (msg === "Invalid or expired OTP") recordFailedAttempt("super_admin");
      return res.status(400).json({ success: false, message: msg });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Verification failed" });
  }
};

export const setupTotpController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Not authenticated",
        code: "NOT_AUTHENTICATED",
      });
    }

    if (req.user.id !== 0) {
      return res.status(403).json({
        success: false,
        message: "Super admin only",
        code: "SUPER_ADMIN_ONLY",
      });
    }

    const { secret, otpauth } = await generateSuperAdminTotpSecretService();
    const qrcode = await import("qrcode");
    const qrDataUrl = await qrcode.toDataURL(otpauth);

    (global as any).__pendingTotpSecret = secret;

    return res.json({
      success: true,
      qrCode: qrDataUrl,
      manualKey: secret,
      message:
        "Scan the QR code with your authenticator app, then verify a code. After verification, put the secret into SUPER_ADMIN_TOTP_SECRET in .env and restart.",
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || "Failed to generate TOTP" });
  }
};

export const verifyTotpSetupController = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Not authenticated",
        code: "NOT_AUTHENTICATED",
      });
    }

    if (req.user.id !== 0) {
      return res.status(403).json({
        success: false,
        message: "Super admin only",
        code: "SUPER_ADMIN_ONLY",
      });
    }

    const { code } = req.body;
    const pendingSecret = (global as any).__pendingTotpSecret;

    if (!pendingSecret) {
      return res.status(400).json({
        success: false,
        message: "No pending TOTP setup. Start setup again.",
      });
    }

    const result = await verifySuperAdminTotpSetupService(code, pendingSecret);
    delete (global as any).__pendingTotpSecret;

    return res.json({
      success: true,
      message:
        "TOTP verified. Add SUPER_ADMIN_TOTP_SECRET and SUPER_ADMIN_BACKUP_CODES to .env, set SUPER_ADMIN_TOTP_ENABLED=true, and restart the server.",
      secret: result.secret,
      backupCodes: result.backupCodes,
    });
  } catch (error: any) {
    return res.status(400).json({ success: false, message: error.message || "Verification failed" });
  }
};

export const forgotPasswordController = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: "email is required" });

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address" });
    }

    await forgotPasswordService(email);
    res.json({ success: true, message: "Password reset code sent to your email" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to send reset code" });
  }
};

export const verifyResetCodeController = async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ success: false, message: "email and code are required" });
    }
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, message: "Reset code must be 6 digits" });
    }

    await verifyResetCodeService(email, code);
    res.json({ success: true, message: "Code verified successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Invalid or expired code" });
  }
};

export const resetPasswordController = async (req: Request, res: Response) => {
  try {
    const { email, newPassword } = req.body;
    if (!email || !newPassword) {
      return res.status(400).json({ success: false, message: "email and newPassword are required" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
    }
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: "Password must include uppercase, lowercase, and a number",
      });
    }

    await resetPasswordService(email, newPassword);
    res.json({ success: true, message: "Password reset successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to reset password" });
  }
};

export const getMeController = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.user!.id;
    const admin = await getMeService(id);
    res.json({ success: true, data: admin });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to fetch profile" });
  }
};