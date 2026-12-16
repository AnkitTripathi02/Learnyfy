import axiosInstance from "./axiosInstance";

export interface ContactMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
}

export const sendContactMessage = async (data: ContactMessage) => {
  const response = await axiosInstance.post("/contact", data);
  return response.data;
};
