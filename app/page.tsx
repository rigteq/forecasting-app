"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "react-toastify";
import {
  Eye,
  EyeOff,
  Mail,
  LifeBuoy,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Send,
  KeyRound,
  Lock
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
  const [showPassword, setShowPassword] = useState(false);

  // PIN login state (4-box OTP-style auto-submit)
  const [pinDigits, setPinDigits] = useState<string[]>(["", "", "", ""]);
  const [showPin, setShowPin] = useState(false);
  const pinInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const usernameInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMaskedEmail, setForgotMaskedEmail] = useState("");

  // 2FA login state
  const [challengeToken, setChallengeToken] = useState("");
  const [twoFaMaskedEmail, setTwoFaMaskedEmail] = useState("");
  const [otp, setOtp] = useState("");

  // Shared UI state
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const notifyError = (message: string) => {
    toast.dismiss("auth-error");
    toast.error(message, {
      position: "top-right",
      autoClose: 5000,
      toastId: "auth-error",
    });
  };

  const notifySuccess = (message: string) => {
    toast.dismiss("auth-info");
    toast.success(message, {
      position: "top-right",
      autoClose: 4000,
      toastId: "auth-info",
    });
  };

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

  const goBackToLogin = () => {
    setViewMode("login");
    setOtp("");
    setChallengeToken("");
    setPinDigits(["", "", "", ""]);
  };

  const handleToggleLoginMethod = () => {
    setPinDigits(["", "", "", ""]);
    if (loginMethod === "PASSWORD") {
      setShowPin(false);
      setLoginMethod("PIN");
      setTimeout(() => {
        if (username.trim()) {
          pinInputRefs.current[0]?.focus();
        } else {
          usernameInputRef.current?.focus();
        }
      }, 20);
    } else {
      setLoginMethod("PASSWORD");
      setTimeout(() => {
        passwordInputRef.current?.focus();
      }, 20);
    }
  };

  const submitPinLogin = async (fullPin: string) => {
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      notifyError("Please enter your username first.");
      setPinDigits(["", "", "", ""]);
      usernameInputRef.current?.focus();
      return;
    }

    if (!/^\d{4}$/.test(fullPin)) {
      notifyError("Please enter a valid 4-digit PIN");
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
          loginMethod: "PIN",
          pin: fullPin,
        }),
      });

      const payload = await parseJsonSafely(res);
      const data = payload?.data as
        | { accessToken?: string; refreshToken?: string; role?: string; requires2fa?: string; challengeToken?: string; maskedEmail?: string }
        | undefined;

      if (!res.ok || payload?.status === "ERROR") {
        notifyError(
          getSafeUiErrorMessage(
            payload?.message || payload?.error,
            "Invalid username or 4-digit PIN"
          )
        );
        setPinDigits(["", "", "", ""]);
        setTimeout(() => pinInputRefs.current[0]?.focus(), 30);
        return;
      }

      if (!data) {
        notifyError("Unable to sign in right now. Please try again shortly.");
        setPinDigits(["", "", "", ""]);
        return;
      }

      if (data.requires2fa === "true") {
        setChallengeToken(data.challengeToken || "");
        setTwoFaMaskedEmail(data.maskedEmail || "your registered email");
        setOtp("");
        setPinDigits(["", "", "", ""]);
        setViewMode("2fa");
        return;
      }

      if (!data.accessToken || !data.refreshToken || !data.role) {
        notifyError("Unable to sign in right now. Please try again shortly.");
        setPinDigits(["", "", "", ""]);
        return;
      }

      completeLoginRedirect({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        role: data.role,
      });
    } catch {
      notifyError("Unable to reach the server. Please check your connection and try again.");
      setPinDigits(["", "", "", ""]);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePinDigitChange = (index: number, value: string) => {
    if (isLoading) return;
    const digitsOnly = value.replace(/\D/g, "");
    if (!digitsOnly) {
      const updated = [...pinDigits];
      updated[index] = "";
      setPinDigits(updated);
      return;
    }

    // Handle multi-digit input (e.g., autofill or fast paste)
    if (digitsOnly.length > 1) {
      const updated = [...pinDigits];
      for (let offset = 0; offset < digitsOnly.length && index + offset < 4; offset++) {
        updated[index + offset] = digitsOnly[offset];
      }
      setPinDigits(updated);
      const nextEmpty = updated.findIndex((d) => !d);
      if (nextEmpty !== -1) {
        pinInputRefs.current[nextEmpty]?.focus();
      } else {
        pinInputRefs.current[3]?.focus();
        submitPinLogin(updated.join(""));
      }
      return;
    }

    const updated = [...pinDigits];
    updated[index] = digitsOnly;
    setPinDigits(updated);

    if (index < 3) {
      pinInputRefs.current[index + 1]?.focus();
    }

    if (updated.every((d) => /^\d$/.test(d))) {
      submitPinLogin(updated.join(""));
    }
  };

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isLoading) return;
    if (e.key === "Backspace") {
      if (pinDigits[index]) {
        const updated = [...pinDigits];
        updated[index] = "";
        setPinDigits(updated);
      } else if (index > 0) {
        const updated = [...pinDigits];
        updated[index - 1] = "";
        setPinDigits(updated);
        pinInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      pinInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 3) {
      pinInputRefs.current[index + 1]?.focus();
    }
  };

  const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (isLoading) return;
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (!pasted) return;
    e.preventDefault();
    const updated = ["", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      updated[i] = pasted[i];
    }
    setPinDigits(updated);
    if (pasted.length === 4) {
      pinInputRefs.current[3]?.focus();
      submitPinLogin(updated.join(""));
    } else {
      pinInputRefs.current[pasted.length]?.focus();
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (loginMethod === "PIN") {
      await submitPinLogin(pinDigits.join(""));
      return;
    }

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      notifyError("Please enter your username.");
      return;
    }

    if (!password) {
      notifyError("Please enter your password.");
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
          password,
        }),
      });

      const payload = await parseJsonSafely(res);
      const data = payload?.data as
        | { accessToken?: string; refreshToken?: string; role?: string; requires2fa?: string; challengeToken?: string; maskedEmail?: string }
        | undefined;

      if (!res.ok || payload?.status === "ERROR") {
        notifyError(
          getSafeUiErrorMessage(
            payload?.message || payload?.error,
            "Unable to sign in right now. Please check your credentials or try again shortly."
          )
        );
        return;
      }

      if (!data) {
        notifyError("Unable to sign in right now. Please try again shortly.");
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
        notifyError("Unable to sign in right now. Please try again shortly.");
        return;
      }

      completeLoginRedirect({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        role: data.role,
      });
    } catch {
      notifyError("Unable to reach the server. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify2faSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!/^\d{6}$/.test(otp.trim())) {
      notifyError("Please enter the 6-digit verification code from your email.");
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
        notifyError(
          getSafeUiErrorMessage(
            payload?.message || payload?.error,
            "Invalid verification code. Please check your email and try again."
          )
        );
        return;
      }

      if (!data || !data.accessToken || !data.refreshToken || !data.role) {
        notifyError("Unable to complete verification right now. Please sign in again.");
        return;
      }

      completeLoginRedirect({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        role: data.role,
      });
    } catch {
      notifyError("Unable to verify code right now. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend2faOtp = async () => {
    setIsResending(true);
    try {
      const res = await fetch("/api/backend/api/auth/login/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken }),
      });
      const payload = await parseJsonSafely(res);
      if (!res.ok || payload?.status === "ERROR") {
        notifyError(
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
      notifySuccess("A fresh 6-digit code has been sent to your email.");
    } catch {
      notifyError("Could not resend code right now. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  const submitForgotPasswordRequest = async (emailInput: string) => {
    const trimmed = emailInput.trim();
    if (!trimmed) {
      notifyError("Please enter your registered email address.");
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      notifyError("Please enter a valid email address (for example, name@company.com).");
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
        notifyError(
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
      notifySuccess("Reset link sent! Please check your inbox.");
    } catch {
      notifyError("Unable to reach the server right now. Please try again shortly.");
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
        <div className="hidden lg:flex flex-col justify-center items-center w-[60%] bg-[#1c5ba9] p-6 text-white relative overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white to-transparent"></div>

          <div className="relative z-10 text-center flex flex-col items-center">
            <div className="bg-white p-5 rounded-2xl shadow-xl mb-6">
              <Image
                src="/velogo.png"
                alt="Vardhan Enterprises Logo"
                width={230}
                height={110}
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
        <div className="w-full lg:w-[40%] flex flex-col justify-center items-center px-6 py-4 sm:px-8 sm:py-6 lg:px-12 lg:py-4 bg-white relative z-10 shadow-[-10px_0_30px_rgba(0,0,0,0.05)]">
          <div className="w-full max-w-sm flex flex-col">
            <div className="lg:hidden mb-4 flex justify-center">
              <Image
                src="/velogo.png"
                alt="Vardhan Enterprises Logo"
                width={170}
                height={75}
                className="object-contain"
                style={{ width: "auto", height: "auto" }}
                priority
              />
            </div>

            {/* VIEW 1: SIGN IN */}
            {viewMode === "login" && (
              <>
                <div className="mb-6 text-center lg:text-left">
                  <h2 className="text-3xl font-bold text-gray-900 mb-1.5 tracking-tight">Welcome Back</h2>
                  <p className="text-gray-500 font-medium text-sm">Please sign in to your account</p>
                </div>

                <form onSubmit={handleLoginSubmit} className="w-full flex flex-col gap-3.5" noValidate>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="username"
                      className="text-xs font-bold text-gray-600 uppercase tracking-wide"
                    >
                      Username
                    </label>
                    <input
                      ref={usernameInputRef}
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full h-[50px] px-4 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none"
                      required
                      autoComplete="username"
                      id="username"
                      name="username"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between h-4">
                      <label
                        htmlFor={loginMethod === "PIN" ? "pin-digit-0" : "password"}
                        className="text-xs font-bold text-gray-600 uppercase tracking-wide"
                      >
                        {loginMethod === "PIN" ? "4-Digit PIN" : "Password"}
                      </label>
                      <button
                        type="button"
                        onClick={() => setViewMode("forgot")}
                        className="text-xs font-semibold text-[#1c5ba9] hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>

                    {loginMethod === "PASSWORD" ? (
                      <div className="relative h-[50px]">
                        <input
                          ref={passwordInputRef}
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full h-full px-4 pr-12 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none"
                          required
                          autoComplete="current-password"
                          id="password"
                          name="password"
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
                    ) : (
                      <div className="flex items-center gap-2 h-[50px]">
                        <div className="grid grid-cols-4 gap-2 flex-1 h-full">
                          {pinDigits.map((digit, idx) => (
                            <input
                              key={idx}
                              id={idx === 0 ? "pin-digit-0" : undefined}
                              ref={(el) => {
                                pinInputRefs.current[idx] = el;
                              }}
                              type={showPin ? "text" : "password"}
                              inputMode="numeric"
                              maxLength={1}
                              value={digit}
                              disabled={isLoading}
                              onChange={(e) => handlePinDigitChange(idx, e.target.value)}
                              onKeyDown={(e) => handlePinKeyDown(idx, e)}
                              onPaste={handlePinPaste}
                              aria-label={`PIN digit ${idx + 1}`}
                              className="w-full h-full text-center text-lg font-mono font-bold rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent outline-none transition-all disabled:opacity-60"
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowPin(!showPin)}
                          className="w-10 h-full flex items-center justify-center rounded border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer shrink-0"
                          tabIndex={-1}
                          aria-label={showPin ? "Hide PIN" : "Show PIN"}
                        >
                          {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`w-full py-3 mt-1.5 text-white text-sm font-bold rounded shadow-lg transition-all duration-200 uppercase tracking-wide cursor-pointer ${
                      isLoading
                        ? "bg-[#1c5ba9]/70 cursor-not-allowed"
                        : "bg-[#1c5ba9] hover:bg-[#154682] active:scale-[0.98]"
                    }`}
                  >
                    {isLoading ? "Authenticating..." : "Sign In"}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleLoginMethod}
                    disabled={isLoading}
                    className="w-full py-2.5 border-2 border-[#1c5ba9] text-[#1c5ba9] bg-[#1c5ba9]/5 hover:bg-[#1c5ba9]/10 text-sm font-bold rounded transition-all duration-200 uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-60"
                  >
                    {loginMethod === "PASSWORD" ? (
                      <>
                        <KeyRound size={16} />
                        Login with PIN
                      </>
                    ) : (
                      <>
                        <Lock size={16} />
                        Login with Password
                      </>
                    )}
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

                <form onSubmit={handleForgotSubmit} className="flex flex-col gap-4" noValidate>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="forgot-email"
                      className="text-xs font-bold text-gray-600 uppercase tracking-wide"
                    >
                      Email Address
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

            {/* Minimalist Bottom Support Link */}
            {viewMode !== "support" && (
              <div className="mt-3.5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setViewMode("support")}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-400 hover:text-[#1c5ba9] transition-colors cursor-pointer"
                >
                  <LifeBuoy size={12} />
                  <span>Need help?</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Sticky Footer */}
      <footer className="w-full bg-black text-gray-400 py-2.5 px-6 flex justify-end items-center text-xs font-medium z-20">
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
