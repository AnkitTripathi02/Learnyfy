import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { resetPassword } from "../api/authApi";

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) {
      await Swal.fire({ icon: "error", title: "Invalid reset link", background: "#161122", color: "#fff" });
      return;
    }
    if (password.length < 8) {
      await Swal.fire({ icon: "warning", title: "Password too short", text: "Use at least 8 characters.", background: "#161122", color: "#fff" });
      return;
    }
    if (password !== confirmPassword) {
      await Swal.fire({ icon: "warning", title: "Passwords do not match", background: "#161122", color: "#fff" });
      return;
    }

    try {
      setLoading(true);
      await resetPassword(token, password);
      await Swal.fire({ icon: "success", title: "Password reset", text: "You can now log in.", background: "#161122", color: "#fff", confirmButtonColor: "#8b5cf6" });
      navigate("/login");
    } catch (error: any) {
      await Swal.fire({ icon: "error", title: "Reset failed", text: error?.response?.data?.message || "Please try again.", background: "#161122", color: "#fff" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0f0b1f] px-4 text-white">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-3xl border border-white/10 bg-[#161122] p-8 shadow-2xl">
        <h1 className="text-3xl font-bold">Set a new password</h1>
        <p className="mt-2 text-sm text-slate-400">Choose a strong password for your Learnyfy account.</p>
        <label className="mt-6 block text-sm text-slate-300">New password</label>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-purple-400" />
        <label className="mt-4 block text-sm text-slate-300">Confirm password</label>
        <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-purple-400" />
        <button disabled={loading} className="mt-6 w-full rounded-xl bg-purple-600 px-4 py-3 font-semibold disabled:opacity-60">{loading ? "Resetting..." : "Reset password"}</button>
      </form>
    </main>
  );
};

export default ResetPassword;
