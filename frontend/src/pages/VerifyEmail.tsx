import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../api/authApi";

type VerificationStatus = "verifying" | "verified" | "email-warning" | "error";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<VerificationStatus>("verifying");
  const [message, setMessage] = useState("Checking your verification link...");

  useEffect(() => {
    let active = true;
    const token = searchParams.get("token");
    if (!token) {
      setStatus("error");
      setMessage("This verification link is missing its token. Request a new link.");
      return () => {
        active = false;
      };
    }

    setStatus("verifying");
    setMessage("Checking your verification link...");
    verifyEmail(token)
      .then((response) => {
        if (!active) return;
        setStatus(response.data.confirmation_email_sent === false ? "email-warning" : "verified");
        setMessage(response.message);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const detail = axios.isAxiosError<{ message?: string; detail?: string }>(error)
          ? error.response?.data?.message || error.response?.data?.detail
          : undefined;
        setStatus("error");
        setMessage(detail || "Verification failed. The link may be invalid or expired.");
      });

    return () => {
      active = false;
    };
  }, [searchParams]);

  const isComplete = status === "verified" || status === "email-warning";
  const heading = isComplete
    ? "Email verified"
    : status === "error"
      ? "Verification unsuccessful"
      : "Email verification";
  const messageColor = status === "error"
    ? "text-red-300"
    : status === "email-warning"
      ? "text-amber-300"
      : "text-slate-300";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0f0b1f] px-4 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#161122] p-8 text-center">
        <h1 className="text-3xl font-bold">{heading}</h1>
        <p
          className={`mt-4 ${messageColor}`}
          role={status === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {message}
        </p>
        <button onClick={() => navigate("/login")} className="mt-6 rounded-xl bg-purple-600 px-5 py-3 font-semibold">Go to login</button>
      </section>
    </main>
  );
};

export default VerifyEmail;
