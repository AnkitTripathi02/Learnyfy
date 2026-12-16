import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import LoginForm from "../components/auth/LoginForm";
import SignupForm from "../components/auth/SignupForm";

const Login = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const initialEmail =
    location.state && typeof location.state.email === "string"
      ? location.state.email
      : "";
  const signupNotice =
    location.state && typeof location.state.notice === "string"
      ? location.state.notice
      : "";
  const [mode, setMode] = useState<"login" | "signup">
    (location.pathname === "/signup" ? "signup" : "login");

  useEffect(() => {
    setMode(location.pathname === "/signup" ? "signup" : "login");
  }, [location.pathname]);

  const switchToLogin = () => {
    setMode("login");
    navigate("/login");
  };

  const switchToSignup = () => {
    setMode("signup");
    navigate("/signup");
  };

  return (
    <AuthLayout>
      <div className="mb-7 flex rounded-xl border border-white/10 bg-black/20 p-1">
        {[
          { key: "login", label: "Login" },
          { key: "signup", label: "Sign Up" },
        ].map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => (key === "login" ? switchToLogin() : switchToSignup())}
            className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors duration-200 ${
              mode === key
                ? "bg-white/10 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "login" ? (
        <LoginForm onSignup={switchToSignup} />
      ) : (
        <SignupForm
          onLogin={switchToLogin}
          initialEmail={initialEmail}
          initialNotice={signupNotice}
        />
      )}
    </AuthLayout>
  );
};

export default Login;