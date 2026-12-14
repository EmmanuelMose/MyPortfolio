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
      return {
        contactEmail: map["contact_email"] || null,
        contactPhone: map["contact_phone"] || null,
        superAdminWhatsapp: map["super_admin_whatsapp"] || null,
      };
    }
    return {};
  } catch {
    return {};
  }
};