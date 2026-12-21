import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type DownloadRequestPayload = {
  requestType: "CV" | "RESUME" | "CERTIFICATION";
  targetId?: number | null;
  requesterEmail: string;
  requesterName: string;
  reason: string;
};

const getBaseUrl = (): string => {
  const fromEnv = import.meta.env.VITE_API_URL as string | undefined;
  if (fromEnv && fromEnv.trim().length > 0) {
    return fromEnv.replace(/\/+$/, "");
  }
  return "http://localhost:5000/api";
};

export const submitDownloadRequest = async (data: DownloadRequestPayload) => {
  const url = `${getBaseUrl()}/download-requests`;
  try {
    const response = await axios.post(url, data, {
      headers: { "Content-Type": "application/json" },
      timeout: 15000,
    });
    return response.data;
  } catch (err: any) {
    if (err?.response) {
      throw err;
    }
    if (err?.code === "ERR_NETWORK" || err?.message === "Network Error") {
      throw new Error(
        "Cannot reach the server. Please make sure the backend is running and try again."
      );
    }
    if (err?.code === "ECONNABORTED") {
      throw new Error("Request timed out. Please check your connection and try again.");
    }
    throw new Error(err?.message || "Failed to submit request");
  }
};

export const getCvViewUrl = (): string => {
  return `${getBaseUrl()}/hero-profile/cv/view`;
};