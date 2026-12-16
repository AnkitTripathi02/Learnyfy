import axiosInstance from "./axiosInstance";

export interface DiscussionReply {
  id: number;
  lesson_id: string;
  content: string;
  author: string;
  is_instructor_answer: boolean;
  created_at: string | null;
  vote_count: number;
  voted?: boolean;
}

export interface DiscussionThread extends DiscussionReply {
  replies: DiscussionReply[];
  course_title?: string | null;
  lesson_title?: string;
  course_id?: string;
}

export interface LessonPersonalization {
  note: string;
  is_bookmarked: boolean;
}

export const getLessonDiscussions = async (lessonId: string) => {
  const response = await axiosInstance.get<DiscussionThread[]>(
    `/lessons/${lessonId}/discussions`
  );
  return response.data;
};

export const getAdminDiscussions = async (unansweredOnly: boolean) => {
  const response = await axiosInstance.get<DiscussionThread[]>(
    "/admin/discussions",
    { params: { unanswered_only: unansweredOnly } }
  );
  return response.data;
};

export const createLessonQuestion = async (lessonId: string, content: string) => {
  const response = await axiosInstance.post<DiscussionThread>(
    `/lessons/${lessonId}/discussions`,
    { content }
  );
  return response.data;
};

export const createLessonReply = async (
  lessonId: string,
  discussionId: number,
  content: string,
  isInstructorAnswer = false
) => {
  const response = await axiosInstance.post<DiscussionReply>(
    `/lessons/${lessonId}/discussions/${discussionId}/replies`,
    { content, is_instructor_answer: isInstructorAnswer }
  );
  return response.data;
};

export const toggleDiscussionVote = async (
  lessonId: string,
  discussionId: number
) => {
  const response = await axiosInstance.post<{ voted: boolean; vote_count: number }>(
    `/lessons/${lessonId}/discussions/${discussionId}/vote`
  );
  return response.data;
};

export const getLessonPersonalization = async (lessonId: string) => {
  const response = await axiosInstance.get<LessonPersonalization>(
    `/lessons/${lessonId}/personalization`
  );
  return response.data;
};

export const saveLessonPersonalization = async (
  lessonId: string,
  data: LessonPersonalization
) => {
  const response = await axiosInstance.put<LessonPersonalization>(
    `/lessons/${lessonId}/personalization`,
    data
  );
  return response.data;
};
