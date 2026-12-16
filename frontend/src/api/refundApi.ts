import axiosInstance from "./axiosInstance";

export interface MyPayment {
  id: number;
  course_id: string;
  course_title: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string | null;
  can_request_refund: boolean;
  refund: {
    id: number;
    status: string;
    reason: string;
    admin_note: string | null;
  } | null;
}

export interface RefundRecord {
  id: number;
  payment_id: number;
  user_id: string;
  user_name: string;
  user_email: string;
  course_id: string;
  course_title: string;
  amount: number;
  currency: string;
  razorpay_refund_id: string | null;
  processed_at: string | null;
  reason: string;
  admin_note: string | null;
  status: string;
  payment_status: string;
  created_at: string | null;
}

export const getMyPayments = async () => {
  const response = await axiosInstance.get<MyPayment[]>("/payments/mine");
  return response.data;
};

export const submitRefundRequest = async (paymentId: number, reason: string) => {
  const response = await axiosInstance.post(
    `/payments/${paymentId}/refund-request`,
    { reason }
  );
  return response.data;
};

export const getRefundRequests = async () => {
  const response = await axiosInstance.get<RefundRecord[]>("/admin/refunds");
  return response.data;
};

export const approveRefundRequest = async (id: number, adminNote?: string) => {
  const response = await axiosInstance.post(`/admin/refunds/${id}/approve`, {
    admin_note: adminNote || null,
  });
  return response.data;
};

export const rejectRefundRequest = async (id: number, adminNote?: string) => {
  const response = await axiosInstance.post(`/admin/refunds/${id}/reject`, {
    admin_note: adminNote || null,
  });
  return response.data;
};

export const syncRefundRequest = async (id: number) => {
  const response = await axiosInstance.post(`/admin/refunds/${id}/sync`);
  return response.data;
};
