import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type EducationItem = {
  id: number;
  institutionName: string;
  degreeOrCourse: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  imageCloudinaryUrl?: string | null;
  imageUrl?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export const fetchEducation = async (): Promise<EducationItem[]> => {
  const response = await axios.get(`${ApiDomain}/education`);
  if (response.data?.success && Array.isArray(response.data.data)) {
    return response.data.data.sort(
      (a: EducationItem, b: EducationItem) =>
        a.displayOrder - b.displayOrder
    );
  }
  return [];
};