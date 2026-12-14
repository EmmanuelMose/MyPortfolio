import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type Technology = {
  id: number;
  name: string;
  imageCloudinaryUrl?: string | null;
  imageUrl?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export const fetchTechnologies = async (): Promise<Technology[]> => {
  const response = await axios.get(`${ApiDomain}/technologies`);
  if (response.data?.success && Array.isArray(response.data.data)) {
    return response.data.data.sort(
      (a: Technology, b: Technology) => a.displayOrder - b.displayOrder
    );
  }
  return [];
};