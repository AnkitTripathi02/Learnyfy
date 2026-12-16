import axiosInstance from "./axiosInstance";

export interface CourseAccessRecord {
  id: number;
  user_id: string;
  user_name: string;
  user_email: string;
  course_id: string;
  course_title: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string | null;
}

export const getCourseAccessRecords = async () => {
  const response = await axiosInstance.get<CourseAccessRecord[]>("/admin/enrollments");
  return response.data;
};

export const setCourseAccess = async (id: number, isActive: boolean) => {
  const response = await axiosInstance.patch(`/admin/enrollments/${id}/access`, {
    is_active: isActive,
  });
  return response.data;
};
