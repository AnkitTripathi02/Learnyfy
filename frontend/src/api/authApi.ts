import axiosInstance from "./axiosInstance";
import { clearAuthSession } from "../utils/authStorage";

export const signup = async (data: {
  full_name: string;
  email: string;
  password: string;
}) => {
  const response = await axiosInstance.post("/auth/signup", data);
  return response.data;
};

export const login = async (data: {
  email: string;
  password: string;
  remember_me: boolean;
}) => {
  const response = await axiosInstance.post("/auth/login", data);
  return response.data;
};

export const loginWithGoogle = async (accessToken: string, rememberMe: boolean) => {
  const response = await axiosInstance.post("/auth/google", {
    access_token: accessToken,
    remember_me: rememberMe,
  });
  return response.data;
};

export const logout = async () => {
  try {
    await axiosInstance.post("/auth/logout");
  } catch (error) {
    console.warn("Could not revoke the saved login on the server.", error);
  } finally {
    clearAuthSession();
  }
};

export const forgotPassword = async (email: string) => {
  const response = await axiosInstance.post("/auth/forgot-password", { email });
  return response.data;
};

export const resetPassword = async (token: string, password: string) => {
  const response = await axiosInstance.post("/auth/reset-password", { token, password });
  return response.data;
};

export const requestEmailVerification = async (email: string) => {
  const response = await axiosInstance.post("/auth/request-email-verification", { email });
  return response.data;
};

export interface EmailVerificationResponse {
  success: boolean;
  message: string;
  data: { confirmation_email_sent: boolean | null };
}

export const verifyEmail = async (token: string) => {
  const response = await axiosInstance.post<EmailVerificationResponse>("/auth/verify-email", { token });
  return response.data;
};

export const sendSignupOtp = async (email: string) => {
  const response = await axiosInstance.post("/auth/send-signup-otp", { email });
  return response.data;
};

export const verifySignupOtp = async (email: string, otp: string) => {
  const response = await axiosInstance.post<{
    success: boolean;
    message: string;
    data: { confirmation_email_sent: boolean | null };
  }>("/auth/verify-signup-otp", { email, otp });
  return response.data;
};