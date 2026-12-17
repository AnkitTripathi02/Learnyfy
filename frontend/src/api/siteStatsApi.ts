import axiosInstance from "./axiosInstance";

export interface SiteStats {
  total_students: number;
  total_courses: number;
}

export const getSiteStats = async (): Promise<SiteStats> => {
  const response = await axiosInstance.get<SiteStats>("/site-stats");
  return response.data;
};
