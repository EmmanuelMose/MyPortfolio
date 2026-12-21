import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type ExperienceItem = {
  id: number;
  companyName: string;
  roleTitle: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export const fetchExperience = async (): Promise<ExperienceItem[]> => {
  const response = await axios.get(`${ApiDomain}/experience`);
  if (response.data?.success && Array.isArray(response.data.data)) {
    return response.data.data.sort(
      (a: ExperienceItem, b: ExperienceItem) =>
        a.displayOrder - b.displayOrder
    );
  }
  return [];
};