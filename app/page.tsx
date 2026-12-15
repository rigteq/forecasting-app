"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Eye,
  EyeOff,
  Lock,
  KeyRound,
  Mail,
  LifeBuoy,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Send
} from "lucide-react";
import { getSafeUiErrorMessage, parseJsonSafely } from "@/utils/safeErrors";

type ViewMode = "login" | "forgot" | "forgot-sent" | "2fa" | "support";
type LoginMethod = "PASSWORD" | "PIN";

const SUPPORT_EMAIL = "support@vardhanforecasting.com";
const EMAIL_REGEX = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export default function Login() {
  const router = useRouter();

  const [viewMode, setViewMode] = useState<ViewMode>("login");
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("PASSWORD");

  // Login credentials
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPin, setShowPin] = useState(false);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMaskedEmail, setForgotMaskedEmail] = useState("");

  // 2FA login state
  const [challengeToken, setChallengeToken] = useState("");
  const [twoFaMaskedEmail, setTwoFaMaskedEmail] = useState("");
  const [otp, setOtp] = useState("");

  // Shared UI state
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    const role = localStorage.getItem("role");

    if (token) {
      if (role === "ROLE_ADMIN" || role === "ADMIN") {
        router.replace("/dashboard");
      } else {
        router.replace("/user-dashboard");
      }
    }
  }, [router]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") === "forgot") {
        setViewMode("forgot");
      }
    }
  }, []);

  const clearAuthStorage = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("role");
  };

  const completeLoginRedirect = (data: { accessToken: string; refreshToken: string; role: string }) => {
    localStorage.setItem("accessToken", data.accessToken);
    localStorage.setItem("refreshToken", data.refreshToken);
    localStorage.setItem("role", data.role);

    if (data.role === "ROLE_ADMIN" || data.role === "ADMIN") {
      router.replace("/dashboard");
    } else {
      router.replace("/user-dashboard");
    }
  };

  const handleSwitchMethod = (method: LoginMethod) => {
    setLoginMethod(method);
    setError("");
    setInfoMessage("");
  };

  const goBackToLogin = () => {
    setViewMode("login");
    setError("");
    setInfoMessage("");
    setOtp("");
    setChallengeToken("");
  };

  const handleLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError("Please enter your username.");
      return;
    }

    if (loginMethod === "PIN") {
      if (!/^\d{4}$/.test(pin)) {
        setError("Please enter your 4-digit numeric PIN.");
        return;
      }
    } else if (!password) {
      setError("Please enter your password.");
      return;
    }

    setIsLoading(true);
    clearAuthStorage();

    try {
      const res = await fetch("/api/backend/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: trimmedUsername,
          loginMethod,
          password: loginMethod === "PASSWORD" ? password : null,
          pin: loginMethod === "PIN" ? pin : null,
        }),
      });

      const payload = await parseJsonSafely(res);
      const data = payload?.data as
        | { accessToken?: string; refreshToken?: string; role?: string; requires2fa?: string; challengeToken?: string; maskedEmail?: string }
        | undefined;

      if (!res.ok || payload?.status === "ERROR") {
        setError(
          getSafeUiErrorMessage(
            payload?.message || payload?.error,
            "Unable to sign in right now. Please check your credentials or try again shortly."
          )
        );
        return;
      }

      if (!data) {
        setError("Unable to sign in right now. Please try again shortly.");
        return;
      }

      if (data.requires2fa === "true") {
        setChallengeToken(data.challengeToken || "");
        setTwoFaMaskedEmail(data.maskedEmail || "your registered email");
        setOtp("");
        setViewMode("2fa");
        return;
      }

      if (!data.accessToken || !data.refreshToken || !data.role) {
        setError("Unable to sign in right now. Please try again shortly.");
        return;
      }

      completeLoginRedirect({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        role: data.role,
      });
    } catch {
      setError("Unable to reach the server. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify2faSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");

    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Please enter the 6-digit verification code from your email.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/backend/api/auth/login/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken, otp: otp.trim() }),
      });

      const payload = await parseJsonSafely(res);
      const data = payload?.data as { accessToken?: string; refreshToken?: string; role?: string } | undefined;

      if (!res.ok || payload?.status === "ERROR") {
        setError(
          getSafeUiErrorMessage(
            payload?.message || payload?.error,
            "Invalid verification code. Please check your email and try again."
          )
        );
        return;
      }

      if (!data || !data.accessToken || !data.refreshToken || !data.role) {
        setError("Unable to complete verification right now. Please sign in again.");
        return;
      }

      completeLoginRedirect({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        role: data.role,
      });
    } catch {
      setError("Unable to verify code right now. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend2faOtp = async () => {
    setError("");
    setInfoMessage("");
    setIsResending(true);
    try {
      const res = await fetch("/api/backend/api/auth/login/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken }),
      });
      const payload = await parseJsonSafely(res);
      if (!res.ok || payload?.status === "ERROR") {
        setError(
          getSafeUiErrorMessage(
            payload?.message || payload?.error,
            "Could not resend verification code. Please sign in again."
          )
        );
        return;
      }
      if (typeof payload?.data?.challengeToken === "string") {
        setChallengeToken(payload.data.challengeToken);
      }
      if (typeof payload?.data?.maskedEmail === "string") {
        setTwoFaMaskedEmail(payload.data.maskedEmail);
      }
      setInfoMessage("A fresh 6-digit code has been sent to your email.");
    } catch {
      setError("Could not resend code right now. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  const submitForgotPasswordRequest = async (emailInput: string) => {
    setError("");
    setInfoMessage("");

    const trimmed = emailInput.trim();
    if (!trimmed) {
      setError("Please enter your registered email address.");
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setError("Please enter a valid email address (for example, name@company.com).");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/backend/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const payload = await parseJsonSafely(res);
      if (!res.ok || payload?.status === "ERROR") {
        setError(
          getSafeUiErrorMessage(
            payload?.message || payload?.error,
            "We could not send a reset link right now. Please verify your email or contact support@vardhanforecasting.com."
          )
        );
        return;
      }

      setForgotMaskedEmail(
        typeof payload?.data?.maskedEmail === "string" ? payload.data.maskedEmail : trimmed
      );
      setViewMode("forgot-sent");
      setInfoMessage("Reset link sent! Please check your inbox.");
    } catch {
      setError("Server error while sending reset email. Please try again shortly.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitForgotPasswordRequest(forgotEmail);
  };

  return (
    <div className="flex flex-col min-h-screen bg-white font-sans text-gray-900 overflow-x-hidden">
      <main className="flex-grow flex w-full">
        {/* Left 60% Branding */}
        <div className="hidden lg:flex flex-col justify-center items-center w-[60%] bg-[#1c5ba9] p-8 text-white relative overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white to-transparent"></div>

          <div className="relative z-10 text-center flex flex-col items-center">
            <div className="bg-white p-6 rounded-2xl shadow-xl mb-8">
              <Image
                src="/velogo.png"
                alt="Vardhan Enterprises Logo"
                width={250}
                height={120}
                className="object-contain"
                style={{ width: "auto", height: "auto" }}
                priority
              />
            </div>
            <p className="text-blue-100 text-lg md:text-xl font-medium max-w-lg leading-relaxed">
              Advanced Forecasting &amp; Inventory Management System
            </p>
          </div>
        </div>

        {/* Right 40% Auth Panel */}
        <div className="w-full lg:w-[40%] flex flex-col justify-center items-center p-6 sm:p-8 lg:p-14 bg-white relative z-10 shadow-[-10px_0_30px_rgba(0,0,0,0.05)]">
          {/* Top-Right Minimalist Contact Admin / Support Button */}
          {viewMode !== "support" && (
            <div className="w-full flex justify-end mb-4 lg:mb-0 lg:absolute lg:top-6 lg:right-6">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setInfoMessage("");
                  setViewMode("support");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-gray-600 hover:text-[#1c5ba9] bg-gray-100 hover:bg-blue-50 border border-gray-200 hover:border-blue-200 transition-colors cursor-pointer"
              >
                <LifeBuoy size={14} />
                <span>Contact Admin / Support</span>
              </button>
            </div>
          )}

          <div className="w-full max-w-sm flex flex-col">
            <div className="lg:hidden mb-6 flex justify-center">
              <Image
                src="/velogo.png"
                alt="Vardhan Enterprises Logo"
                width={180}
                height={80}
                className="object-contain"
                style={{ width: "auto", height: "auto" }}
                priority
              />
            </div>

            {/* VIEW 1: SIGN IN (PASSWORD OR 4-DIGIT PIN) */}
            {viewMode === "login" && (
              <>
                <div className="mb-7 text-center lg:text-left">
                  <h2 className="text-3xl font-bold text-gray-900 mb-1.5 tracking-tight">Welcome Back</h2>
                  <p className="text-gray-500 font-medium text-sm">
                    Sign in using your Password or 4-Digit PIN
                  </p>
                </div>

                {/* Method Selector Tabs */}
                <div
                  className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 rounded-lg mb-5 border border-gray-200"
                  role="tablist"
                  aria-label="Login Method"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginMethod === "PASSWORD"}
                    onClick={() => handleSwitchMethod("PASSWORD")}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      loginMethod === "PASSWORD"
                        ? "bg-white text-[#1c5ba9] shadow-sm"
                        : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    <Lock size={14} />
                    <span>Password</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginMethod === "PIN"}
                    onClick={() => handleSwitchMethod("PIN")}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      loginMethod === "PIN"
                        ? "bg-white text-[#1c5ba9] shadow-sm"
                        : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    <KeyRound size={14} />
                    <span>4-Digit PIN</span>
                  </button>
                </div>

                <form onSubmit={handleLoginSubmit} className="w-full flex flex-col gap-4" noValidate>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="username"
                      className="text-xs font-bold text-gray-600 uppercase tracking-wide"
                    >
                      Username
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-4 py-3 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none"
                      required
                      autoComplete="username"
                      id="username"
                      name="username"
                      placeholder="Enter your username"
                    />
                  </div>

                  {loginMethod === "PASSWORD" ? (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="password"
                          className="text-xs font-bold text-gray-600 uppercase tracking-wide"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setError("");
                            setInfoMessage("");
                            setViewMode("forgot");
                          }}
                          className="text-xs font-semibold text-[#1c5ba9] hover:underline cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full px-4 py-3 pr-12 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none"
                          required
                          autoComplete="current-password"
                          id="password"
                          name="password"
                          placeholder="Enter your password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                          tabIndex={-1}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="pin"
                          className="text-xs font-bold text-gray-600 uppercase tracking-wide"
                        >
                          4-Digit PIN
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setError("");
                            setInfoMessage("");
                            setViewMode("forgot");
                          }}
                          className="text-xs font-semibold text-[#1c5ba9] hover:underline cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showPin ? "text" : "password"}
                          inputMode="numeric"
                          pattern="\d{4}"
                          maxLength={4}
                          value={pin}
                          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                          className="w-full px-4 py-3 pr-12 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none font-mono tracking-[0.5em] text-center text-lg"
                          required
                          autoComplete="one-time-code"
                          id="pin"
                          name="pin"
                          placeholder="••••"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPin(!showPin)}
                          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                          tabIndex={-1}
                          aria-label={showPin ? "Hide PIN" : "Show PIN"}
                        >
                          {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      <p className="text-[11px] text-gray-500">
                        You can set or update your 4-digit PIN anytime in Profile Settings.
                      </p>
                    </div>
                  )}

                  {error && (
                    <div className="text-red-600 text-sm font-medium p-3 bg-red-50 border border-red-200 rounded-lg">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`w-full py-3.5 mt-2 text-white text-sm font-bold rounded shadow-lg transition-all duration-200 uppercase tracking-wide cursor-pointer ${
                      isLoading
                        ? "bg-[#1c5ba9]/70 cursor-not-allowed"
                        : "bg-[#1c5ba9] hover:bg-[#154682] active:scale-[0.98]"
                    }`}
                  >
                    {isLoading ? "Authenticating..." : `Sign In with ${loginMethod === "PIN" ? "PIN" : "Password"}`}
                  </button>
                </form>
              </>
            )}

            {/* VIEW 2: 2FA EMAIL OTP VERIFICATION */}
            {viewMode === "2fa" && (
              <div className="w-full flex flex-col">
                <div className="mb-6">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1c5ba9] flex items-center justify-center mb-4">
                    <ShieldCheck size={24} />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-1.5">Two-Step Verification</h2>
                  <p className="text-sm text-gray-500 leading-relaxed">
                    We sent a 6-digit verification code to{" "}
                    <span className="font-semibold text-gray-800">{twoFaMaskedEmail}</span>.
                    Enter it below to complete your sign in.
                  </p>
                </div>

                <form onSubmit={handleVerify2faSubmit} className="flex flex-col gap-4" noValidate>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="otp-code"
                      className="text-xs font-bold text-gray-600 uppercase tracking-wide"
                    >
                      6-Digit Email Code
                    </label>
                    <input
                      id="otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="000000"
                      className="w-full px-4 py-3.5 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none font-mono text-2xl tracking-[0.45em] text-center"
                      autoFocus
                    />
                    <p className="text-[11px] text-gray-500">
                      Check your Inbox or Spam folder. The code expires in 10 minutes.
                    </p>
                  </div>

                  {error && (
                    <div className="text-red-600 text-sm font-medium p-3 bg-red-50 border border-red-200 rounded-lg">
                      {error}
                    </div>
                  )}

                  {infoMessage && (
                    <div className="text-emerald-700 text-sm font-medium p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                      {infoMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`w-full py-3.5 text-white text-sm font-bold rounded shadow-lg transition-all uppercase tracking-wide cursor-pointer ${
                      isLoading
                        ? "bg-[#1c5ba9]/70 cursor-not-allowed"
                        : "bg-[#1c5ba9] hover:bg-[#154682] active:scale-[0.98]"
                    }`}
                  >
                    {isLoading ? "Verifying..." : "Verify & Sign In"}
                  </button>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={handleResend2faOtp}
                      disabled={isResending}
                      className="text-xs font-semibold text-[#1c5ba9] hover:underline disabled:opacity-60 cursor-pointer"
                    >
                      {isResending ? "Sending new code..." : "Resend Code"}
                    </button>
                    <button
                      type="button"
                      onClick={goBackToLogin}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                      <ArrowLeft size={14} />
                      Back to Login
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* VIEW 3: FORGOT PASSWORD */}
            {viewMode === "forgot" && (
              <div className="w-full flex flex-col">
                <div className="mb-5">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1c5ba9] flex items-center justify-center mb-4">
                    <Mail size={24} />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-1.5">Forgot Your Password?</h2>
                  <p className="text-sm text-gray-500 leading-relaxed">
                    No worries — resetting your password takes less than a minute.
                  </p>
                </div>

                {/* Layman-friendly 3-step guide */}
                <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-4 mb-5">
                  <p className="text-xs font-bold text-[#1c5ba9] uppercase tracking-wide mb-2">
                    How it works (3 Easy Steps)
                  </p>
                  <ol className="text-xs text-gray-700 space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Type the email address linked to your account below.</li>
                    <li>
                      Open the email from <span className="font-semibold">{SUPPORT_EMAIL}</span> and click{" "}
                      <span className="font-semibold">Reset My Password</span>.
                    </li>
                    <li>Enter a new password and sign right back in.</li>
                  </ol>
                </div>

                <form onSubmit={handleForgotSubmit} className="flex flex-col gap-4" noValidate>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="forgot-email"
                      className="text-xs font-bold text-gray-600 uppercase tracking-wide"
                    >
                      Registered Email Address
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@company.com"
                      autoComplete="email"
                      className="w-full px-4 py-3 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none"
                      autoFocus
                    />
                  </div>

                  {error && (
                    <div className="text-red-600 text-sm font-medium p-3 bg-red-50 border border-red-200 rounded-lg">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`w-full py-3.5 text-white text-sm font-bold rounded shadow-lg transition-all uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer ${
                      isLoading
                        ? "bg-[#1c5ba9]/70 cursor-not-allowed"
                        : "bg-[#1c5ba9] hover:bg-[#154682] active:scale-[0.98]"
                    }`}
                  >
                    <Send size={15} />
                    {isLoading ? "Sending Reset Link..." : "Send Reset Link"}
                  </button>

                  <button
                    type="button"
                    onClick={goBackToLogin}
                    className="w-full py-2.5 mt-1 border border-gray-300 rounded text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    Back to Login
                  </button>
                </form>
              </div>
            )}

            {/* VIEW 4: FORGOT PASSWORD EMAIL SENT CONFIRMATION */}
            {viewMode === "forgot-sent" && (
              <div className="w-full flex flex-col">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                  <CheckCircle2 size={30} />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Check Your Email</h2>
                <p className="text-sm text-gray-600 leading-relaxed mb-4">
                  We have sent a password reset link to{" "}
                  <span className="font-bold text-gray-900">{forgotMaskedEmail}</span> from{" "}
                  <span className="font-semibold text-[#1c5ba9]">{SUPPORT_EMAIL}</span>.
                </p>

                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-5 text-xs text-gray-600 space-y-2 leading-relaxed">
                  <p className="font-bold text-gray-800">Helpful Tips:</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Click the blue <span className="font-semibold">Reset My Password</span> button inside the email.</li>
                    <li>The link stays active for <span className="font-semibold">30 minutes</span>.</li>
                    <li>If you do not see it within 2 minutes, check your <span className="font-semibold">Spam or Junk</span> folder.</li>
                  </ul>
                </div>

                {error && (
                  <div className="text-red-600 text-sm font-medium p-3 mb-3 bg-red-50 border border-red-200 rounded-lg">
                    {error}
                  </div>
                )}

                {infoMessage && (
                  <div className="text-emerald-700 text-sm font-medium p-3 mb-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                    {infoMessage}
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => submitForgotPasswordRequest(forgotEmail)}
                    disabled={isLoading}
                    className="w-full py-3 bg-blue-50 hover:bg-blue-100 text-[#1c5ba9] border border-blue-200 rounded text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isLoading ? "Resending..." : "Resend Reset Link"}
                  </button>

                  <button
                    type="button"
                    onClick={goBackToLogin}
                    className="w-full py-3 bg-[#1c5ba9] hover:bg-[#154682] text-white rounded text-xs font-bold uppercase tracking-wide shadow transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    Back to Login
                  </button>
                </div>
              </div>
            )}

            {/* VIEW 5: CONTACT ADMIN / SUPPORT */}
            {viewMode === "support" && (
              <div className="w-full flex flex-col">
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1c5ba9] flex items-center justify-center mb-4">
                  <LifeBuoy size={24} />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Contact Admin &amp; Support</h2>
                <p className="text-sm text-gray-600 leading-relaxed mb-5">
                  Having trouble signing in, need an account update, or want to share feedback?
                  Send an email to our support team at <a href={`mailto:${SUPPORT_EMAIL}?subject=Vardhan%20Forecasting%20Support%20/%20Feedback`} className="text-[#1c5ba9] hover:underline">
                    {SUPPORT_EMAIL}
                  </a> and we will assist you promptly.
                </p>

                <div className="flex flex-col gap-3">

                  <button
                    type="button"
                    onClick={goBackToLogin}
                    className="w-full py-3 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded text-xs font-bold uppercase tracking-wide transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    Back to Login
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Sticky Footer */}
      <footer className="w-full bg-black text-gray-400 py-3 px-6 flex justify-end items-center text-xs font-medium z-20">
        <span>
          Powered by{" "}
          <a
            href="https://rigteq.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white hover:text-blue-400 font-bold transition-colors"
          >
            rigteq
          </a>
        </span>
      </footer>
    </div>
  );
}
