import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaLock,
} from "react-icons/fa";
import Swal from "sweetalert2";
import { forgotPassword, login, sendSignupOtp, verifySignupOtp } from "../../api/authApi";
import { saveAuthSession } from "../../utils/authStorage";
import GoogleAuthButton from "./GoogleAuthButton";

interface LoginFormProps {
  onSignup: () => void;
}

const LoginForm = ({ onSignup }: LoginFormProps) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => localStorage.getItem("rememberEmail") || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(
    () => localStorage.getItem("rememberSession") === "true"
  );
  const [loading, setLoading] = useState(false);

  const handleForgotPassword = async () => {
    const result = await Swal.fire({
      title: "Reset your password",
      input: "email",
      inputLabel: "Email address",
      inputValue: email,
      inputPlaceholder: "Enter your email",
      showCancelButton: true,
      confirmButtonText: "Send reset link",
      confirmButtonColor: "#8b5cf6",
      cancelButtonColor: "#374151",
      background: "#161122",
      color: "#ffffff",
      inputAttributes: { autocomplete: "email" },
    });

    if (!result.isConfirmed || !result.value) return;

    try {
      const response = await forgotPassword(result.value);
      const payload = response?.data ?? response;
      const resetToken = payload?.reset_token;
      await Swal.fire({
        icon: "success",
        title: "Reset request sent",
        text: resetToken
          ? "SMTP is not configured. Use this local development reset link."
          : "Check your email for reset instructions.",
        input: resetToken ? "text" : undefined,
        inputValue: resetToken
          ? `${window.location.origin}/reset-password?token=${resetToken}`
          : undefined,
        background: "#161122",
        color: "#ffffff",
        confirmButtonColor: "#8b5cf6",
      });
    } catch (error: any) {
      await Swal.fire({
        icon: "error",
        title: "Unable to send reset",
        text: error?.response?.data?.message || "Please try again.",
        background: "#161122",
        color: "#ffffff",
        confirmButtonColor: "#ef4444",
      });
    }
  };

  useEffect(() => {
    if (rememberMe) {
      localStorage.setItem("rememberEmail", email);
    }
  }, [email, rememberMe]);

  const handleLogin = async () => {
    if (!email.trim()) {
      await Swal.fire({
        icon: "warning",
        title: "Email required",
        text: "Please enter your email address.",
        background: "#161122",
        color: "#ffffff",
        confirmButtonColor: "#8b5cf6",
        customClass: {
          popup: "rounded-3xl",
          confirmButton: "rounded-xl px-6 py-3",
        },
      });
      return;
    }

    if (!password.trim()) {
      await Swal.fire({
        icon: "warning",
        title: "Password required",
        text: "Please enter your password.",
        background: "#161122",
        color: "#ffffff",
        confirmButtonColor: "#8b5cf6",
        customClass: {
          popup: "rounded-3xl",
          confirmButton: "rounded-xl px-6 py-3",
        },
      });
      return;
    }

    try {
      setLoading(true);
      Swal.fire({
        title: "Signing in...",
        text: "Please wait while we verify your account.",
        background: "#161122",
        color: "#ffffff",
        allowOutsideClick: false,
        allowEscapeKey: false,
        showConfirmButton: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });

      const response = await login({ email, password, remember_me: rememberMe });
      const payload = response?.data ?? response;
      const token = payload?.access_token ?? payload?.data?.access_token;
      const rawUser = payload?.user ?? payload?.data?.user;
      const user = rawUser && {
        ...rawUser,
        is_new_user: payload?.is_new_user ?? payload?.data?.is_new_user ?? false,
      };

      if (!token || !user) {
        throw new Error("Invalid login response from server.");
      }

      saveAuthSession(token, user, rememberMe);

      if (rememberMe) {
        localStorage.setItem("rememberEmail", email);
      } else {
        localStorage.removeItem("rememberEmail");
      }

      Swal.close();

      await Swal.fire({
        icon: "success",
        title: user.is_new_user ? "Welcome to Learnyfy!" : "Welcome back!",
        text: `${user.is_new_user ? "Welcome" : "Welcome back"}, ${user.full_name}!`,
        background: "#161122",
        color: "#ffffff",
        confirmButtonColor: "#8b5cf6",
        customClass: {
          popup: "rounded-3xl",
          confirmButton: "rounded-xl px-6 py-3",
        },
      });

      if (user.role === "admin") {
        navigate("/admin/dashboard");
      } else {
        navigate("/dashboard");
      }
    } catch (error: any) {
      Swal.close();

      const message =
        error?.response?.data?.message ||
        error?.response?.data?.detail ||
        error?.message ||
        "Invalid email or password.";

      if (error?.response?.status === 403) {
        const resendResult = await Swal.fire({
          icon: "warning",
          title: "Email verification required",
          text: "Send a new OTP to your email?",
          showCancelButton: true,
          confirmButtonText: "Send OTP",
          cancelButtonText: "Cancel",
          confirmButtonColor: "#8b5cf6",
          background: "#161122",
          color: "#ffffff",
        });

        if (resendResult.isConfirmed) {
          try {
            await sendSignupOtp(email);
            const otpResult = await Swal.fire({
              title: "Enter verification OTP",
              input: "text",
              inputPlaceholder: "6-digit OTP",
              inputAttributes: {
                inputmode: "numeric",
                maxlength: "6",
                pattern: "[0-9]{6}",
                autocomplete: "one-time-code",
              },
              showCancelButton: true,
              confirmButtonText: "Verify",
              confirmButtonColor: "#8b5cf6",
              background: "#161122",
              color: "#ffffff",
              preConfirm: (otp) => {
                if (!/^\d{6}$/.test(otp || "")) {
                  Swal.showValidationMessage("Enter a valid 6-digit OTP.");
                  return false;
                }
                return otp;
              },
            });
            if (otpResult.isConfirmed) {
              await verifySignupOtp(email, otpResult.value);
              await Swal.fire({
                icon: "success",
                title: "Email verified",
                text: "Now login again.",
                background: "#161122",
                color: "#ffffff",
                confirmButtonColor: "#8b5cf6",
              });
            }
          } catch (otpError: any) {
            await Swal.fire({
              icon: "error",
              title: "Verification failed",
              text: otpError?.response?.data?.message || "Could not verify the OTP.",
              background: "#161122",
              color: "#ffffff",
              confirmButtonColor: "#ef4444",
            });
          }
        }
      } else {
      await Swal.fire({
        icon: "error",
        title: "Login failed",
        text: message,
        background: "#161122",
        color: "#ffffff",
        confirmButtonColor: "#ef4444",
        customClass: {
          popup: "rounded-3xl",
          confirmButton: "rounded-xl px-6 py-3",
        },
      });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border-0 bg-transparent p-0 shadow-none">
      <div className="mb-7 mt-2">
        <h2 className="font-serif text-3xl font-medium text-white sm:text-4xl">Welcome back</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          Login to continue your learning journey.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-300">Email</label>
          <div className="flex items-center gap-3 rounded-xl border border-gray-500 bg-white/[0.04] px-3">
            <FaEnvelope className="text-slate-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-300">Password</label>
          <div className="flex items-center gap-3 rounded-xl border border-gray-500 bg-white/[0.04] px-3">
            <FaLock className="text-slate-400" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-500"
            />
            <button type="button" onClick={() => setShowPassword((prev) => !prev)} className="text-slate-400 hover:text-white">
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs text-slate-300 sm:text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 accent-purple-500"
            />
            Remember me
          </label>

          <button type="button" onClick={handleForgotPassword} className="text-purple-300 transition hover:text-purple-200">
            Forgot password?
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogin}
          disabled={loading}
          className={`auth-submit-button w-full rounded-xl bg-[#7954b8] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-black/20 transition duration-200 hover:bg-[#8964c8] ${
            loading ? "cursor-not-allowed opacity-70" : "hover:scale-[1.01]"
          }`}
        >
          {loading ? "Logging in..." : "Log In →"}
        </button>

        <div className="my-3 flex items-center gap-4">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-xs uppercase tracking-[0.2em] text-slate-500">or continue with</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <GoogleAuthButton rememberMe={rememberMe} />

        <p className="pt-1 text-center text-sm text-slate-400">
          Don’t have an account?
          <button type="button" onClick={onSignup} className="ml-2 font-medium text-purple-300 hover:text-purple-200">
            Create account
          </button>
        </p>
      </div>
    </div>
  );
};

export default LoginForm;