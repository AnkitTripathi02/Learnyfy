import axiosInstance from "./axiosInstance";

export const getCourseReviews = async (courseId: string) => {
  const response = await axiosInstance.get(`/courses/${courseId}/reviews`);
  return response.data;
};

export const saveCourseReview = async (courseId: string, data: { rating: number; title?: string; comment?: string }) => {
  const response = await axiosInstance.put(`/courses/${courseId}/reviews`, data);
  return response.data;
};

export const getWishlist = async () => {
  const response = await axiosInstance.get("/wishlist");
  return response.data;
};

export const addToWishlist = async (courseId: string) => {
  const response = await axiosInstance.put(`/courses/${courseId}/wishlist`);
  return response.data;
};

export const removeFromWishlist = async (courseId: string) => {
  const response = await axiosInstance.delete(`/courses/${courseId}/wishlist`);
  return response.data;
};

export const getCourseQuizzes = async (courseId: string) => {
  const response = await axiosInstance.get(`/courses/${courseId}/quizzes`);
  return response.data;
};

export const getQuiz = async (quizId: number) => {
  const response = await axiosInstance.get(`/quizzes/${quizId}`);
  return response.data;
};

export const submitQuiz = async (quizId: number, answers: Record<string, string>) => {
  const response = await axiosInstance.post(`/quizzes/${quizId}/submit`, { answers });
  return response.data;
};

export const createQuiz = async (courseId: string, data: { title: string; description?: string; passing_score: number; time_limit_minutes?: number; max_attempts?: number }) => {
  const response = await axiosInstance.post(`/courses/${courseId}/quizzes`, data);
  return response.data;
};

export const createQuizQuestion = async (quizId: number, data: { question: string; option_a: string; option_b: string; option_c: string; option_d: string; correct_option: string; marks?: number }) => {
  const response = await axiosInstance.post(`/quizzes/${quizId}/questions`, data);
  return response.data;
};
