import axiosInstance from "./axiosInstance";

export interface CouponQuote {
  code: string;
  codes: string[];
  discount_percent: number;
  base_amount: number;
  discount_amount: number;
  final_amount: number;
}

export interface CouponRecord {
  id: number;
  code: string;
  user_email: string;
  source_course: string;
  redeemed_course: string | null;
  discount_percent: number;
  redeemed_at: string | null;
  created_at: string;
  is_active: boolean;
  expires_at: string | null;
  allow_combination: boolean;
  status: "available" | "inactive" | "expired" | "used";
}

export interface NewCoupon {
  code: string;
  user_email: string;
  source_course_id: string;
  discount_percent: number;
  expires_at?: string | null;
  allow_combination: boolean;
}

export const validateCoupon = async (courseId: string, codes: string[]) => {
  const response = await axiosInstance.post<CouponQuote>("/payments/validate-coupon", {
    course_id: courseId,
    codes,
  });
  return response.data;
};

export const getAdminCoupons = async () => {
  const response = await axiosInstance.get<CouponRecord[]>("/admin/coupons");
  return response.data;
};

export const createAdminCoupon = async (data: NewCoupon) => {
  const response = await axiosInstance.post<CouponRecord>("/admin/coupons", data);
  return response.data;
};

export const updateAdminCouponPolicy = async (
  id: number,
  policy: Pick<CouponRecord, "is_active" | "expires_at" | "allow_combination">
) => {
  const response = await axiosInstance.patch(
    `/admin/coupons/${id}/policy`,
    policy
  );
  return response.data;
};
