import axiosInstance from "./axiosInstance";

export const createPaymentOrder = async (
    courseId: string,
    userId: string,
    couponCodes?: string[]
) => {
    const response = await axiosInstance.post("/payments/create-order", {
        course_id: courseId,
        user_id: userId,
        ...(couponCodes?.length ? { coupon_codes: couponCodes } : {}),
    });

    return response.data;
};

export const verifyPayment = async (data: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    course_id: string;
    user_id: string;
}) => {
    const response = await axiosInstance.post(
        "/payments/verify",
        data
    );

    return response.data;
};

export const reportPaymentStatus = async (
    orderId: string,
    status: "failed" | "cancelled"
) => {
    const response = await axiosInstance.post(
        `/payments/orders/${encodeURIComponent(orderId)}/status`,
        { status }
    );
    return response.data;
};