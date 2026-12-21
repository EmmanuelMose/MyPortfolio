import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type Certification = {
  id: number;
  title: string;
  description?: string | null;
  issuer: string;
  imageCloudinaryUrl?: string | null;
  imageUrl?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export const fetchCertifications = async (): Promise<Certification[]> => {
  const response = await axios.get(`${ApiDomain}/certifications`);
  if (response.data?.success && Array.isArray(response.data.data)) {
    return response.data.data.sort(
      (a: Certification, b: Certification) =>
        a.displayOrder - b.displayOrder
    );
  }
  return [];
};