import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { FaCreditCard, FaUndo } from "react-icons/fa";
import Swal from "sweetalert2";
import {
  getMyPayments,
  submitRefundRequest,
  type MyPayment,
} from "../api/refundApi";

const MyPayments = () => {
  const [payments, setPayments] = useState<MyPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPayments(await getMyPayments());
    } catch (loadError: unknown) {
      console.error("Failed to load payment history:", loadError);
      setError("Could not load your payments. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const requestRefund = async (payment: MyPayment) => {
    const result = await Swal.fire({
      title: "Request a refund",
      text: "Tell us why you are requesting a refund. Requests must be made within 7 days of purchase.",
      input: "textarea",
      inputPlaceholder: "Please describe your reason (at least 10 characters)...",
      inputAttributes: { maxlength: "2000", "aria-label": "Refund reason" },
      showCancelButton: true,
      confirmButtonText: "Submit request",
      confirmButtonColor: "#4f46e5",
      background: "#161122",
      color: "#ffffff",
      inputValidator: (value) => {
        if (!value || value.trim().length < 10) {
          return "Please enter at least 10 characters.";
        }
        return null;
      },
    });
    if (!result.isConfirmed || !result.value) return;

    setBusyId(payment.id);
    setError("");
    try {
      await submitRefundRequest(payment.id, String(result.value).trim());
      await loadPayments();
      void Swal.fire({
        icon: "success",
        title: "Request submitted",
        text: "Your course access stays active while the admin reviews your request.",
        background: "#161122",
        color: "#ffffff",
      });
    } catch (requestError: unknown) {
      console.error("Failed to submit refund request:", requestError);
      const message = axios.isAxiosError<{ detail?: string }>(requestError)
        ? requestError.response?.data?.detail || "Could not submit the refund request."
        : "Could not submit the refund request.";
      setError(message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 text-white">
      <header className="flex items-center gap-3">
        <span className="rounded-xl bg-indigo-500/15 p-3 text-xl text-indigo-300">
          <FaCreditCard />
        </span>
        <div>
          <h1 className="text-3xl font-bold">Payments & refunds</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review purchases and request a full refund within 7 days.
          </p>
        </div>
      </header>

      <div className="rounded-xl border border-amber-400/15 bg-amber-500/[0.05] p-4 text-sm leading-6 text-amber-100/80">
        Access remains active while a refund is under review. If the refund is approved and accepted by the payment gateway, course access is revoked.
      </div>

      {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-4 text-sm text-rose-300">{error}</p>}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#161122]">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-400">Loading payment history...</p>
        ) : payments.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400">No payments found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-5 py-4">Course</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4">Payment</th>
                  <th className="px-5 py-4">Refund</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-white">{payment.course_title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {payment.created_at ? new Date(payment.created_at).toLocaleString() : "Date unavailable"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-200">
                      {payment.currency} {payment.amount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-5 py-4 capitalize text-slate-300">{payment.status.replace(/_/g, " ")}</td>
                    <td className="px-5 py-4">
                      {payment.refund ? (
                        <div>
                          <span className="capitalize text-amber-300">{payment.refund.status}</span>
                          {payment.refund.admin_note && (
                            <p className="mt-1 max-w-xs text-xs text-slate-500">{payment.refund.admin_note}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500">None</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {payment.can_request_refund && (
                        <button
                          type="button"
                          disabled={busyId === payment.id}
                          onClick={() => void requestRefund(payment)}
                          className="inline-flex items-center gap-2 rounded-lg border border-indigo-400/20 px-3 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/10 disabled:opacity-50"
                        >
                          <FaUndo />
                          {busyId === payment.id ? "Submitting..." : "Request refund"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyPayments;
