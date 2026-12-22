import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type ContactPayload = {
  name: string;
  email: string;
  phoneNumber: string;
  message: string;
  contactMethod: "email" | "whatsapp";
};

export type PublicSettings = {
  contactEmail?: string | null;
  contactPhone?: string | null;
  superAdminWhatsapp?: string | null;
  superAdminPhoneNumber?: string | null;
  superAdminEmail?: string | null;
};

export type VisitorSession = {
  visitorId: number;
  email: string;
  username: string;
  visitorToken: string;
  needsUsername?: boolean;
};

export type VisitorAdmin = {
  id: number;
  firstName?: string;
  lastName?: string;
  role: "super_admin" | "admin";
  isActive: boolean;
  lastSeenAt: string | null;
};

export type ChatMessage = {
  id: number;
  conversationId: number;
  senderId: number;
  senderRole: "super_admin" | "admin" | "visitor";
  body: string;
  deliveredAt?: string | null;
  readAt?: string | null;
  editedAt?: string | null;
  createdAt: string;
};

export type VisitorConversation = {
  id: number;
  participantAId: number;
  participantAType: "admin" | "visitor";
  participantBId: number;
  participantBType: "admin" | "visitor";
  lastMessageAt: string;
  lastMessagePreview?: string | null;
  unreadCount: number;
  otherParticipant: {
    id: number;
    firstName?: string;
    lastName?: string;
    role: "super_admin" | "admin" | "visitor";
    isActive: boolean;
    lastSeenAt: string | null;
  } | null;
  isSuperAdminInvolved: boolean;
  isVisitorInvolved: boolean;
};

export const submitContact = async (data: ContactPayload) => {
  const response = await axios.post(`${ApiDomain}/contact`, data);
  return response.data;
};

export const fetchPublicSettings = async (): Promise<PublicSettings> => {
  try {
    const response = await axios.get(`${ApiDomain}/settings/public`);
    if (response.data?.success && Array.isArray(response.data.data)) {
      const map: Record<string, string> = {};
      response.data.data.forEach((s: any) => {
        map[s.settingKey] = s.settingValue;
      });
      const whatsapp =
        map["super_admin_phone_number"] ||
        map["super_admin_whatsapp"] ||
        (import.meta.env.VITE_SUPER_ADMIN_PHONE_NUMBER as string | undefined) ||
        (import.meta.env.VITE_SUPER_ADMIN_WHATSAPP as string | undefined) ||
        null;

      const email =
        map["super_admin_email"] ||
        (import.meta.env.VITE_SUPER_ADMIN_EMAIL as string | undefined) ||
        null;

      return {
        contactEmail: map["contact_email"] || email || null,
        contactPhone: map["contact_phone"] || null,
        superAdminWhatsapp: whatsapp,
        superAdminPhoneNumber: whatsapp,
        superAdminEmail: email,
      };
    }
    const envWhatsapp =
      (import.meta.env.VITE_SUPER_ADMIN_PHONE_NUMBER as string | undefined) ||
      (import.meta.env.VITE_SUPER_ADMIN_WHATSAPP as string | undefined) ||
      null;
    const envEmail =
      (import.meta.env.VITE_SUPER_ADMIN_EMAIL as string | undefined) || null;
    return {
      superAdminWhatsapp: envWhatsapp,
      superAdminPhoneNumber: envWhatsapp,
      superAdminEmail: envEmail,
      contactEmail: envEmail,
    };
  } catch {
    const envWhatsapp =
      (import.meta.env.VITE_SUPER_ADMIN_PHONE_NUMBER as string | undefined) ||
      (import.meta.env.VITE_SUPER_ADMIN_WHATSAPP as string | undefined) ||
      null;
    const envEmail =
      (import.meta.env.VITE_SUPER_ADMIN_EMAIL as string | undefined) || null;
    return {
      superAdminWhatsapp: envWhatsapp,
      superAdminPhoneNumber: envWhatsapp,
      superAdminEmail: envEmail,
      contactEmail: envEmail,
    };
  }
};

export const requestVisitorCode = async (email: string) => {
  const response = await axios.post(`${ApiDomain}/chat/visitor/request-code`, { email });
  return response.data;
};

export const verifyVisitorCode = async (email: string, code: string): Promise<VisitorSession> => {
  const response = await axios.post(`${ApiDomain}/chat/visitor/verify-code`, { email, code });
  return response.data.data;
};

export const setVisitorUsername = async (email: string, username: string): Promise<VisitorSession> => {
  const response = await axios.post(`${ApiDomain}/chat/visitor/username`, { email, username });
  return response.data.data;
};

export const getVisitorMe = async (visitorToken: string): Promise<VisitorSession> => {
  const response = await axios.get(`${ApiDomain}/chat/visitor/me`, {
    headers: { "x-visitor-token": visitorToken },
  });
  return response.data.data;
};

export const fetchVisitorAdmins = async (
  visitorToken: string
): Promise<VisitorAdmin[]> => {
  const response = await axios.get(`${ApiDomain}/chat/visitor/admins`, {
    headers: { "x-visitor-token": visitorToken },
  });
  return response.data.data || [];
};

export const fetchVisitorConversations = async (
  visitorToken: string
): Promise<VisitorConversation[]> => {
  const response = await axios.get(`${ApiDomain}/chat/visitor/conversations`, {
    headers: { "x-visitor-token": visitorToken },
  });
  return response.data.data || [];
};

export const startVisitorConversation = async (
  visitorToken: string,
  adminId: number
): Promise<VisitorConversation> => {
  const response = await axios.post(
    `${ApiDomain}/chat/visitor/conversations/with/${adminId}`,
    {},
    { headers: { "x-visitor-token": visitorToken } }
  );
  return response.data.data;
};

export const fetchVisitorMessages = async (
  visitorToken: string,
  conversationId: number
): Promise<ChatMessage[]> => {
  const response = await axios.get(
    `${ApiDomain}/chat/visitor/conversations/${conversationId}/messages`,
    { headers: { "x-visitor-token": visitorToken } }
  );
  return response.data.data || [];
};

export const markVisitorRead = async (
  visitorToken: string,
  conversationId: number,
  upToMessageId?: number
) => {
  const response = await axios.post(
    `${ApiDomain}/chat/visitor/conversations/${conversationId}/read`,
    upToMessageId ? { upToMessageId } : {},
    { headers: { "x-visitor-token": visitorToken } }
  );
  return response.data.data;
};