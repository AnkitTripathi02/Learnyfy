import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../api/authApi";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState("Verifying...");

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      setStatus("Verification link is invalid.");
      return;
    }
    verifyEmail(token)
      .then(() => setStatus("Email verified successfully"))
      .catch(() => setStatus("Verification link is invalid or has expired."));
  }, [searchParams]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0f0b1f] px-4 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#161122] p-8 text-center">
        <h1 className="text-3xl font-bold">Email verification</h1>
        <p className="mt-4 text-slate-300">{status}</p>
        <button onClick={() => navigate("/login")} className="mt-6 rounded-xl bg-purple-600 px-5 py-3 font-semibold">Go to login</button>
      </section>
    </main>
  );
};

export default VerifyEmail;
