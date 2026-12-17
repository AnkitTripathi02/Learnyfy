import axiosInstance from "./axiosInstance";

export interface CourseRecommendation {
  id: string;
  title: string;
  short_description: string;
  thumbnail: string | null;
  category: string | null;
  level: string | null;
  duration: string | null;
  price: number | string | null;
  reason: string;
}

export interface LearningEngagement {
  learning_streak: {
    current_days: number;
    best_days: number;
    last_activity_date: string | null;
  };
  weekly_goal: {
    target: number;
    completed: number;
    week_starts_on: string;
    progress_percent: number;
  };
  badges: Array<{
    code: string;
    name: string;
    description: string;
    earned: boolean;
    earned_at: string | null;
  }>;
  recommendations: CourseRecommendation[];
}

export const getDashboardStats = async () => {
  const response = await axiosInstance.get("/dashboard/stats");
  return response.data;
};

export const getLearningEngagement = async (): Promise<LearningEngagement> => {
  const response = await axiosInstance.get<{ data: LearningEngagement }>(
    "/dashboard/engagement"
  );
  return response.data.data;
};

export const updateWeeklyGoal = async (
  weeklyTarget: number
): Promise<LearningEngagement> => {
  const response = await axiosInstance.put<{ data: LearningEngagement }>(
    "/dashboard/learning-goal",
    { weekly_target: weeklyTarget }
  );
  return response.data.data;
};