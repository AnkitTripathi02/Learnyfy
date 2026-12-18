// import axiosInstance from "./axiosInstance";

// export const getProfile = async () => {
//     const response = await axiosInstance.get("/profile/me");
//     return response.data;
// };

import axiosInstance from "./axiosInstance";
import type { ProfileUpdateResponse } from "../types/profile";

export interface UpdateProfileData {
  full_name: string;
  email: string;
  profile_image?: string | null;
}

export const getMyProfile = async (): Promise<ProfileUpdateResponse> => {
  const response = await axiosInstance.get<ProfileUpdateResponse>("/profile/me");

  return response.data;
};

export const updateMyProfile = async (
  data: UpdateProfileData
) : Promise<ProfileUpdateResponse> => {
  const response = await axiosInstance.put<ProfileUpdateResponse>(
    "/profile/me",
    data
  );

  return response.data;
};