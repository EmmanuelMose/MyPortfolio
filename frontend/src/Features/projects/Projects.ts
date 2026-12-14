import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type Project = {
  id: number;
  title: string;
  description: string;
  imageCloudinaryUrl?: string | null;
  imageUrl?: string | null;
  liveUrl?: string | null;
  githubUrl?: string | null;
  techStack?: string | null;
  displayOrder: number;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export const fetchProjects = async (): Promise<Project[]> => {
  const response = await axios.get(`${ApiDomain}/projects`);
  if (response.data?.success && Array.isArray(response.data.data)) {
    return response.data.data
      .filter((p: Project) => p.isPublished)
      .sort((a: Project, b: Project) => a.displayOrder - b.displayOrder);
  }
  return [];
};