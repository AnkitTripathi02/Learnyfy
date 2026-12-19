import axiosInstance from "./axiosInstance";

export interface AnalyticsData {
    summary: {
        total_revenue: number;
        total_payments: number;
        successful_payments: number;
        pending_payments: number;
        failed_payments: number;
        total_enrollments: number;
        free_enrollments: number;
        paid_enrollments: number;
    };

    monthly_revenue: {
        month: string;
        revenue: number;
    }[];

    monthly_enrollments: {
        month: string;
        enrollments: number;
    }[];

    monthly_users: {
        month: string;
        users: number;
    }[];

    top_courses: {
        course_id: string;
        course_title: string;
        enrollments: number;
        revenue: number;
    }[];
}

export const getAnalytics = async (): Promise<AnalyticsData> => {
    const response = await axiosInstance.get<AnalyticsData>("/admin/analytics");
    return response.data;
};