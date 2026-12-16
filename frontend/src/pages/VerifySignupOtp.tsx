import axios from "axios";
import { FormEvent, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaArrowRight, FaCheckCircle, FaLock } from "react-icons/fa";
import { sendSignupOtp, verifySignupOtp } from "../api/authApi";
import AuthLayout from "../components/auth/AuthLayout";

const EMAIL_KEY = "pendingSignupEmail";
const EXPIRES_AT_KEY = "pendingSignupOtpExpiresAt";
const ATTEMPTS_KEY = "pendingSignupOtpAttempts";
const RESEND_AT_KEY = "pendingSignupOtpResendAt";
const OTP_LIFETIME_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;

type ApiErrorResponse = {
  message?: string;
  detail?: string;
};

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message
      || error.response?.data?.detail
      || "Could not verify this code. Please try again.";
  }
  return error instanceof Error
    ? error.message
    : "Could not verify this code. Please try again.";
};

const VerifySignupOtp = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = location.state as { email?: unknown } | null;
  const routeEmail = typeof routeState?.email === "string" ? routeState.email : "";
  const [email] = useState(
    () => routeEmail || sessionStorage.getItem(EMAIL_KEY) || "",
  );
  const [otp, setOtp] = useState("");
  const [expiresAt, setExpiresAt] = useState(
    () => Number(sessionStorage.getItem(EXPIRES_AT_KEY)) || 0,
  );
  const [resendAt, setResendAt] = useState(
    () => Number(sessionStorage.getItem(RESEND_AT_KEY)) || 0,
  );
  const [attempts, setAttempts] = useState(
    () => Number(sessionStorage.getItem(ATTEMPTS_KEY)) || 0,
  );
  const [now, setNow] = useState(Date.now());
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [successMessage, setSuccessMessage] = useState(
    "Email verified successfully. You can now log in to your Learnyfy account.",
  );

  useEffect(() => {
    if (!email) {
      navigate("/signup", { replace: true });
      return;
    }

    sessionStorage.setItem(EMAIL_KEY, email);
    if (!expiresAt) {
      const nextExpiry = Date.now() + OTP_LIFETIME_MS;
      sessionStorage.setItem(EXPIRES_AT_KEY, String(nextExpiry));
      setExpiresAt(nextExpiry);
    }
    if (!resendAt) {
      const nextResendAt = Date.now() + RESEND_COOLDOWN_MS;
      sessionStorage.setItem(RESEND_AT_KEY, String(nextResendAt));
      setResendAt(nextResendAt);
    }
  }, [email, expiresAt, navigate, resendAt]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const secondsRemaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const resendSecondsRemaining = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const formattedExpiry = `${Math.floor(secondsRemaining / 60)}:${String(secondsRemaining % 60).padStart(2, "0")}`;

  const returnToSignup = () => {
    [EMAIL_KEY, EXPIRES_AT_KEY, ATTEMPTS_KEY, RESEND_AT_KEY]
      .forEach((key) => sessionStorage.removeItem(key));
    navigate("/signup", {
      replace: true,
      state: {
        email,
        notice: "Too many incorrect OTP attempts. Please sign up again to get a new code.",
      },
    });
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    if (secondsRemaining === 0) {
      setError("This code has expired. Request a new code to continue.");
      return;
    }
    if (attempts >= MAX_ATTEMPTS) {
      setError("You have used all attempts. Request a new code to try again.");
      return;
    }

    setIsVerifying(true);
    try {
      const response = await verifySignupOtp(email, otp);
      [EMAIL_KEY, EXPIRES_AT_KEY, ATTEMPTS_KEY, RESEND_AT_KEY]
        .forEach((key) => sessionStorage.removeItem(key));
      setSuccessMessage(response.message);
      setIsVerified(true);
    } catch (verificationError: unknown) {
      const message = getErrorMessage(verificationError);
      const status = axios.isAxiosError(verificationError)
        ? verificationError.response?.status
        : undefined;

      if (message.toLowerCase().includes("incorrect otp")) {
        const nextAttempts = Math.min(attempts + 1, MAX_ATTEMPTS);
        setAttempts(nextAttempts);
        sessionStorage.setItem(ATTEMPTS_KEY, String(nextAttempts));
        if (nextAttempts >= MAX_ATTEMPTS) {
          returnToSignup();
          return;
        }
        setError(
          `Invalid one-time password code. ${MAX_ATTEMPTS - nextAttempts} attempts remaining. Please try again.`,
        );
      } else if (status === 429) {
        returnToSignup();
      } else {
        setError(message);
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    setIsResending(true);
    setError("");
    setNotice("");
    try {
      await sendSignupOtp(email);
      const sentAt = Date.now();
      const nextExpiry = sentAt + OTP_LIFETIME_MS;
      const nextResendAt = sentAt + RESEND_COOLDOWN_MS;
      setOtp("");
      setAttempts(0);
      setExpiresAt(nextExpiry);
      setResendAt(nextResendAt);
      setNow(sentAt);
      sessionStorage.setItem(EXPIRES_AT_KEY, String(nextExpiry));
      sessionStorage.setItem(ATTEMPTS_KEY, "0");
      sessionStorage.setItem(RESEND_AT_KEY, String(nextResendAt));
      setNotice("A new verification code has been sent.");
    } catch (resendError: unknown) {
      setError(getErrorMessage(resendError));
    } finally {
      setIsResending(false);
    }
  };

  const changeEmail = () => navigate("/signup", { state: { email } });

  if (isVerified) {
    return (
      <AuthLayout>
        <div className="text-center">
          <FaCheckCircle className="mx-auto text-5xl text-emerald-400" aria-hidden="true" />
          <h1 className="mt-5 font-serif text-3xl font-medium text-white">Email verified</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {successMessage}
          </p>
          <button
            type="button"
            onClick={() => navigate("/login", { replace: true })}
            className="mt-7 inline-flex w-full items-center justify-center gap-3 rounded-xl bg-[#7954b8] px-5 py-3 font-semibold text-white transition hover:bg-[#8964c8]"
          >
            Go to login <FaArrowRight aria-hidden="true" />
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div>
        <div className="mb-6 mt-2 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-300/20 bg-purple-300/10 text-2xl text-purple-200">
            <FaLock aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-serif text-3xl font-medium text-white">
            Enter one-time password
          </h1>
          <p className="mt-2 text-sm leading-5 text-slate-400">
            A one-time password has been sent to
            <span className="block font-medium text-slate-200">{email}</span>
          </p>
        </div>

        <form onSubmit={handleVerify}>
          <label htmlFor="signup-otp" className="mb-2 block text-sm font-medium text-slate-300">
            Verification code
          </label>
          <div className={`flex items-center rounded-xl border bg-white/[0.04] px-3 transition focus-within:ring-2 ${error ? "border-red-400/70 focus-within:ring-red-400/10" : "border-white/10 focus-within:border-purple-300/60 focus-within:ring-purple-300/10"}`}>
            <input
              id="signup-otp"
              type="text"
              value={otp}
              onChange={(event) => {
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]*"
              aria-label="6-digit one-time password"
              placeholder="Enter 6-digit code"
              className="min-w-0 flex-1 bg-transparent py-3 text-center text-lg tracking-[0.3em] text-white outline-none placeholder:text-sm placeholder:tracking-normal placeholder:text-slate-500"
              autoFocus
            />
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
          {notice && <p role="status" className="mt-2 text-sm text-emerald-300">{notice}</p>}

          <p className="mt-5 text-sm text-slate-400">
            Not your email?{" "}
            <button type="button" onClick={changeEmail} className="font-medium text-purple-300 hover:text-purple-200">
              Change it
            </button>
          </p>

          <button
            type="submit"
            disabled={isVerifying || otp.length !== 6 || secondsRemaining === 0 || attempts >= MAX_ATTEMPTS}
            className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-xl bg-[#7954b8] px-5 py-3 font-semibold text-white transition hover:bg-[#8964c8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isVerifying ? "Verifying..." : "Verify"}
            {!isVerifying && <FaArrowRight aria-hidden="true" />}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate("/login")}
          className="mt-5 block w-full text-center text-sm font-medium text-slate-400 hover:text-white"
        >
          Cancel
        </button>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-1 border-t border-white/10 pt-4 text-sm text-slate-400">
            <span>{attempts}/{MAX_ATTEMPTS} attempts used</span>
            <span aria-hidden="true">·</span>
            <span>{secondsRemaining > 0 ? `Your code will expire in ${formattedExpiry}` : "Your code has expired"}</span>
        </div>
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={isResending || resendSecondsRemaining > 0}
          className="mt-3 block w-full text-center text-sm font-semibold text-purple-300 hover:text-purple-200 disabled:cursor-not-allowed disabled:text-slate-500"
        >
          {isResending
            ? "Sending..."
            : resendSecondsRemaining > 0
              ? `Resend code in ${resendSecondsRemaining}s`
              : "Resend code"}
        </button>
      </div>
    </AuthLayout>
  );
};

export default VerifySignupOtp;
