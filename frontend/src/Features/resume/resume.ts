import axios from "axios";

const getBaseUrl = (): string => {
  const fromEnv = import.meta.env.VITE_API_URL as string | undefined;
  if (fromEnv && fromEnv.trim().length > 0) {
    return fromEnv.replace(/\/+$/, "");
  }
  return "http://localhost:5000/api";
};

export type ResumeRecord = {
  id: number;
  fileCloudinaryUrl?: string | null;
  fileUrl?: string | null;
  originalFilename?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export const fetchResume = async (): Promise<ResumeRecord | null> => {
  try {
    const response = await axios.get(`${getBaseUrl()}/resume`);
    if (response.data?.success && response.data.data) {
      return response.data.data as ResumeRecord;
    }
    return null;
  } catch {
    return null;
  }
};

export const getResumeViewUrl = (): string => `${getBaseUrl()}/resume/view`;