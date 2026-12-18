import { FormEvent, useCallback, useEffect, useState } from "react";
import axios from "axios";
import { FaTicketAlt } from "react-icons/fa";
import Swal from "sweetalert2";

import { getCourses } from "../../../api/courseApi";
import {
  createAdminCoupon,
  CouponRecord,
  getAdminCoupons,
  updateAdminCouponPolicy,
} from "../../../api/couponApi";

interface CourseOption {
  id: string;
  title: string;
}

const fieldClassName =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#1a2b42] px-4 py-3 text-sm text-white outline-none transition focus:border-blue-400";

const AdminCoupons = () => {
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [code, setCode] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [sourceCourseId, setSourceCourseId] = useState("");
  const [discountPercent, setDiscountPercent] = useState(10);
  const [expiresAt, setExpiresAt] = useState("");
  const [allowCombination, setAllowCombination] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoadError("");
      const [couponRows, courseRows] = await Promise.all([
        getAdminCoupons(),
        getCourses(),
      ]);
      setCoupons(couponRows);
      setCourses(courseRows);
      setSourceCourseId((current) => current || courseRows[0]?.id || "");
    } catch (error) {
      console.error("Failed to load coupons:", error);
      setLoadError("Unable to load coupon data. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateCoupon = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const coupon = await createAdminCoupon({
        code: code.trim().toUpperCase(),
        user_email: userEmail.trim(),
        source_course_id: sourceCourseId,
        discount_percent: discountPercent,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        allow_combination: allowCombination,
      });
      setCode("");
      setUserEmail("");
      setExpiresAt("");
      setAllowCombination(false);
      await loadData();
      await Swal.fire({
        icon: "success",
        title: "Coupon created",
        text: `${coupon.code} is assigned to ${coupon.user_email}. Share the code with the student.`,
        background: "#141f33",
        color: "#ffffff",
        confirmButtonColor: "#2563eb",
      });
    } catch (error: unknown) {
      const message = axios.isAxiosError<{ detail?: string; message?: string }>(error)
        ? error.response?.data?.detail ||
          error.response?.data?.message ||
          "Unable to create the coupon."
        : "Unable to create the coupon.";
      await Swal.fire({
        icon: "error",
        title: "Coupon not created",
        text: message,
        background: "#141f33",
        color: "#ffffff",
        confirmButtonColor: "#2563eb",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCouponPolicy = async (
    coupon: CouponRecord,
    changes: Partial<Pick<CouponRecord, "is_active" | "allow_combination">>
  ) => {
    try {
      await updateAdminCouponPolicy(coupon.id, {
        is_active: changes.is_active ?? coupon.is_active,
        expires_at: coupon.expires_at,
        allow_combination: changes.allow_combination ?? coupon.allow_combination,
      });
      await loadData();
    } catch (error: unknown) {
      console.error("Failed to update coupon policy:", error);
      void Swal.fire({
        icon: "error",
        title: "Coupon not updated",
        text: "Could not update the coupon policy. Please try again.",
        background: "#141f33",
        color: "#ffffff",
      });
    }
  };

  return (
    <div className="space-y-4 text-white">
      <header>
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-blue-500/15 p-3 text-xl text-blue-300">
            <FaTicketAlt />
          </span>
          <div>
            <h1 className="text-3xl font-bold">Coupons</h1>
            <p className="mt-1 text-sm text-slate-400">
              Issue a one-time discount code to a student.
            </p>
          </div>
        </div>
      </header>

      <section className="rounded-2xl border border-white/10 bg-[#141f33] p-6 shadow-xl">
        <h2 className="text-lg font-semibold">Issue a coupon</h2>
        <p className="mt-1 text-sm text-slate-400">
          Each code is assigned to one student and can be redeemed once on a paid course.
        </p>
        <form onSubmit={handleCreateCoupon} className="mt-6 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-medium text-slate-300">
            Coupon code
            <input
              required
              minLength={4}
              maxLength={20}
              pattern="[A-Za-z0-9_-]+"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="LEARNY10"
              className={fieldClassName}
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              4–20 letters, numbers, hyphens, or underscores.
            </span>
          </label>

          <label className="text-sm font-medium text-slate-300">
            Student email
            <input
              required
              type="email"
              value={userEmail}
              onChange={(event) => setUserEmail(event.target.value)}
              placeholder="student@example.com"
              className={fieldClassName}
            />
          </label>

          <label className="text-sm font-medium text-slate-300">
            Source course
            <select
              required
              value={sourceCourseId}
              onChange={(event) => setSourceCourseId(event.target.value)}
              className={fieldClassName}
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm font-medium text-slate-300">
            Discount
            <div className="relative">
              <input
                required
                type="number"
                min={1}
                max={100}
                value={discountPercent}
                onChange={(event) => setDiscountPercent(Number(event.target.value))}
                className={`${fieldClassName} pr-10`}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">%</span>
            </div>
          </label>

          <label className="text-sm font-medium text-slate-300">
            Expires at (optional)
            <input
              type="datetime-local"
              min={new Date().toISOString().slice(0, 16)}
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
              className={fieldClassName}
            />
          </label>

          <label className="flex items-center gap-3 self-end rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={allowCombination}
              onChange={(event) => setAllowCombination(event.target.checked)}
              className="accent-blue-500"
            />
            Allow this coupon to combine with other coupons
          </label>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting || courses.length === 0}
              className="rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create coupon"}
            </button>
          </div>
        </form>
      </section>

      <section className="admin-light-table-shell overflow-hidden rounded-2xl border border-white/10 bg-[#141f33] shadow-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold">Issued coupons</h2>
            <p className="mt-1 text-sm text-slate-400">{coupons.length} total</p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 transition hover:bg-white/5"
          >
            Refresh
          </button>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-slate-400">Loading coupons...</p>
        ) : loadError ? (
          <p role="alert" className="p-6 text-sm text-red-300">{loadError}</p>
        ) : coupons.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">No coupons have been issued yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-light-table w-full min-w-[1000px] text-left text-sm">
              <thead className="bg-[#1a2b42] text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-6 py-4">Code</th>
                  <th className="px-6 py-4">Assigned student</th>
                  <th className="px-6 py-4">Source course</th>
                  <th className="px-6 py-4">Discount</th>
                  <th className="px-6 py-4">Expires</th>
                  <th className="px-6 py-4">Stacking</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {coupons.map((coupon) => (
                  <tr key={coupon.id} className="text-slate-300">
                    <td className="px-6 py-4 font-mono font-semibold text-blue-300">{coupon.code}</td>
                    <td className="px-6 py-4">{coupon.user_email}</td>
                    <td className="px-6 py-4">{coupon.source_course}</td>
                    <td className="px-6 py-4">{coupon.discount_percent}%</td>
                    <td className="px-6 py-4">
                      {coupon.expires_at
                        ? new Date(coupon.expires_at).toLocaleString()
                        : "Never"}
                    </td>
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        aria-label={`Allow stacking for ${coupon.code}`}
                        checked={coupon.allow_combination}
                        disabled={Boolean(coupon.redeemed_at)}
                        onChange={(event) => void handleCouponPolicy(coupon, {
                          allow_combination: event.target.checked,
                        })}
                        className="accent-blue-500"
                      />
                    </td>
                    <td className="px-6 py-4">
                      {coupon.redeemed_at ? (
                        <span className="text-emerald-300">
                          Used{coupon.redeemed_course ? ` · ${coupon.redeemed_course}` : ""}
                        </span>
                      ) : (
                        <div className="flex items-center gap-3">
                          <span className={coupon.status === "available" ? "text-amber-300" : "text-rose-300"}>
                            {coupon.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCouponPolicy(coupon, {
                              is_active: !coupon.is_active,
                            })}
                            className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/5"
                          >
                            {coupon.is_active ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminCoupons;
