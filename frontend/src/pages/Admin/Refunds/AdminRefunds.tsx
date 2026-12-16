import { useCallback, useEffect, useMemo, useState } from "react";
import { FaUndo } from "react-icons/fa";
import Swal from "sweetalert2";
import {
  approveRefundRequest,
  getRefundRequests,
  rejectRefundRequest,
  syncRefundRequest,
  type RefundRecord,
} from "../../../api/refundApi";

const AdminRefunds = () => {
  const [requests, setRequests] = useState<RefundRecord[]>([]);
  const [filter, setFilter] = useState("requested");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRequests(await getRefundRequests());
    } catch (loadError: unknown) {
      console.error("Failed to load refund requests:", loadError);
      setError("Could not load refund requests. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const visibleRequests = useMemo(
    () => filter === "all"
      ? requests
      : requests.filter((request) => request.status === filter),
    [filter, requests]
  );

  const review = async (request: RefundRecord, decision: "approve" | "reject") => {
    const approving = decision === "approve";
    const result = await Swal.fire({
      icon: approving ? "warning" : "question",
      title: approving ? "Approve full refund?" : "Decline refund request?",
      text: `${request.course_title} · ${request.currency} ${request.amount.toLocaleString("en-IN")}. Course access remains active during review. If the gateway accepts the refund, access will be revoked.`,
      input: "textarea",
      inputLabel: "Optional note to the student",
      inputAttributes: { maxlength: "2000" },
      showCancelButton: true,
      confirmButtonText: approving ? "Approve & refund" : "Decline request",
      confirmButtonColor: approving ? "#4f46e5" : "#dc2626",
      background: "#161122",
      color: "#ffffff",
    });
    if (!result.isConfirmed) return;

    setBusyId(request.id);
    setError("");
    try {
      if (approving) {
        await approveRefundRequest(request.id, String(result.value || "").trim());
      } else {
        await rejectRefundRequest(request.id, String(result.value || "").trim());
      }
      await loadRequests();
    } catch (decisionError: unknown) {
      console.error("Failed to process refund decision:", decisionError);
      setError(
        "Could not process this refund request. Check the payment configuration and request status, then try again."
      );
    } finally {
      setBusyId(null);
    }
  };

  const syncStatus = async (request: RefundRecord) => {
    setBusyId(request.id);
    setError("");
    try {
      await syncRefundRequest(request.id);
      await loadRequests();
    } catch (syncError: unknown) {
      console.error("Failed to sync refund status:", syncError);
      setError("Could not retrieve the refund status from the payment gateway. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 text-white">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-amber-500/15 p-3 text-xl text-amber-300">
            <FaUndo />
          </span>
          <div>
            <h1 className="text-3xl font-bold">Refund requests</h1>
            <p className="mt-1 text-sm text-slate-400">
              Review requests submitted within 7 days of purchase.
            </p>
          </div>
        </div>
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="rounded-xl border border-white/10 bg-[#161122] px-4 py-3 text-sm text-white outline-none"
        >
          <option value="requested">Needs review</option>
          <option value="processing">Processing</option>
          <option value="processed">Processed</option>
          <option value="rejected">Declined</option>
          <option value="failed">Failed</option>
          <option value="all">All requests</option>
        </select>
      </header>

      <div className="rounded-xl border border-amber-400/15 bg-amber-500/[0.05] p-4 text-sm leading-6 text-amber-100/80">
        Only approve after reviewing the request. The gateway must accept the full refund before the payment is marked refunded; course access is revoked after gateway acceptance.
      </div>

      {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-4 text-sm text-rose-300">{error}</p>}

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#161122] p-10 text-center text-sm text-slate-400">
          Loading refund requests...
        </div>
      ) : visibleRequests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-[#161122] p-10 text-center text-sm text-slate-400">
          No refund requests in this status.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleRequests.map((request) => (
            <article key={request.id} className="rounded-2xl border border-white/10 bg-[#161122] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-lg font-semibold text-white">{request.course_title}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {request.user_name} · {request.user_email}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-indigo-200">
                    {request.currency} {request.amount.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="text-right">
                  <span className="rounded-full bg-white/5 px-3 py-1 text-xs capitalize text-slate-300">
                    {request.status.replace(/_/g, " ")}
                  </span>
                  <p className="mt-2 text-xs text-slate-500">
                    {request.created_at ? new Date(request.created_at).toLocaleString() : "Date unavailable"}
                  </p>
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-white/5 bg-black/10 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Student's reason</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{request.reason}</p>
              </div>
              {request.admin_note && (
                <p className="mt-3 text-sm text-slate-400">Admin note: {request.admin_note}</p>
              )}
              {request.razorpay_refund_id && (
                <p className="mt-2 text-xs text-slate-500">Gateway refund: {request.razorpay_refund_id}</p>
              )}
              {request.status === "processing" && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    disabled={busyId === request.id}
                    onClick={() => void syncStatus(request)}
                    className="rounded-xl border border-indigo-400/20 px-4 py-2 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/10 disabled:opacity-50"
                  >
                    {busyId === request.id ? "Checking..." : "Check gateway status"}
                  </button>
                </div>
              )}
              {request.status === "requested" && (
                <div className="mt-4 flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    disabled={busyId === request.id}
                    onClick={() => void review(request, "reject")}
                    className="rounded-xl border border-rose-400/20 px-4 py-2.5 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-50"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={busyId === request.id}
                    onClick={() => void review(request, "approve")}
                    className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                  >
                    {busyId === request.id ? "Processing..." : "Approve & refund"}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminRefunds;
