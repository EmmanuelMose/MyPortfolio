import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type CommunityMoment = {
  id: number;
  title: string;
  description?: string | null;
  imageCloudinaryUrl?: string | null;
  imageUrl?: string | null;
  dateOfEvent?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export const fetchCommunityMoments = async (): Promise<CommunityMoment[]> => {
  const response = await axios.get(`${ApiDomain}/community-moments`);
  if (response.data?.success && Array.isArray(response.data.data)) {
    return response.data.data.sort(
      (a: CommunityMoment, b: CommunityMoment) =>
        a.displayOrder - b.displayOrder
    );
  }
  return [];
};