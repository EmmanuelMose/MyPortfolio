import axios from "axios";
import { ApiDomain } from "../../utils/APIDomain";

export type HeroProfile = {
  id: number;
  fullName: string;
  greeting: string;
  bio: string;
  cvCloudinaryUrl?: string | null;
  cvUploadUrl?: string | null;
  cvOriginalFilename?: string | null;
  profileImageCloudinaryUrl?: string | null;
  profileImageUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type HeroSkill = {
  id: number;
  title: string;
  displayOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type SocialLink = {
  id: number;
  platformName: string;
  url: string;
  platformIconCloudinaryUrl?: string | null;
  platformIconUrl?: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type AboutData = {
  profile: HeroProfile | null;
  skills: HeroSkill[];
  socialLinks: SocialLink[];
};

export const fetchAboutData = async (): Promise<AboutData> => {
  const [profileRes, skillsRes, socialsRes] = await Promise.allSettled([
    axios.get(`${ApiDomain}/hero-profile`),
    axios.get(`${ApiDomain}/hero-skills`),
    axios.get(`${ApiDomain}/social-links`),
  ]);

  const profile =
    profileRes.status === "fulfilled" && profileRes.value.data?.data
      ? (profileRes.value.data.data as HeroProfile)
      : null;

  const rawSkills =
    skillsRes.status === "fulfilled" && Array.isArray(skillsRes.value.data?.data)
      ? (skillsRes.value.data.data as HeroSkill[])
      : [];
  const skills = rawSkills
    .filter((s) => s.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const rawSocials =
    socialsRes.status === "fulfilled" && Array.isArray(socialsRes.value.data?.data)
      ? (socialsRes.value.data.data as SocialLink[])
      : [];
  const socialLinks = rawSocials
    .filter((s) => s.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return { profile, skills, socialLinks };
};