import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type PictorialCategory = "TECH_FIELD" | "OTHER_ASPECTS_OF_LIFE";

export const PICTORIAL_CATEGORIES: { value: PictorialCategory; label: string }[] = [
  { value: "TECH_FIELD", label: "Tech Field" },
  { value: "OTHER_ASPECTS_OF_LIFE", label: "Other Aspects of Life" },
];

export type Pictorial = {
  id: number;
  category: PictorialCategory;
  title?: string | null;
  description?: string | null;
  imageCloudinaryUrl?: string | null;
  imageUrl?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export const listPictorials = async () => {
  const response = await axios.get(`${ApiDomain}/pictorials`);
  return response.data;
};

export const listPictorialsByCategory = async (category: PictorialCategory) => {
  const response = await axios.get(`${ApiDomain}/pictorials/category/${category}`);
  return response.data;
};

export const listAllPictorials = async () => {
  const results = await Promise.all(
    PICTORIAL_CATEGORIES.map(async (c) => {
      try {
        const response = await listPictorialsByCategory(c.value);
        if (response?.success && Array.isArray(response.data)) {
          return response.data as Pictorial[];
        }
        return [] as Pictorial[];
      } catch {
        return [] as Pictorial[];
      }
    })
  );
  const merged = results.flat();
  const seen = new Set<number>();
  const unique = merged.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
  unique.sort((a, b) => a.displayOrder - b.displayOrder);
  return { success: true, data: unique };
};

export const getPictorialById = async (id: number) => {
  const response = await axios.get(`${ApiDomain}/pictorials/${id}`);
  return response.data;
};

export const categoryLabel = (value: PictorialCategory): string =>
  PICTORIAL_CATEGORIES.find((c) => c.value === value)?.label ?? value;