export interface ProfileUser {
  id?: string | number;
  full_name?: string;
  email?: string;
  role?: string;
  profile_image?: string | null;
  [key: string]: unknown;
}

export interface ProfileUpdateResponse {
  message: string;
  data: ProfileUser;
}

export const getUserSelectedProfileImage = (
  profileImage?: string | null
): string | null =>
  profileImage?.startsWith("data:image/") ? profileImage : null;
