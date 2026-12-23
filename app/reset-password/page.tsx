"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  KeyRound,
  Check
} from "lucide-react";
import { getSafeUiErrorMessage, parseJsonSafely } from "@/utils/safeErrors";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"validating" | "ready" | "invalid" | "success">("validating");
  const [username, setUsername] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const validate = async () => {
      if (!token.trim()) {
        setErrorMessage("Your password reset link is incomplete or missing. Please request a new reset link from the login page.");
        setStatus("invalid");
        return;
      }
      try {
        const res = await fetch(
          `/api/backend/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`
        );
        const payload = await parseJsonSafely(res);
        if (!res.ok || payload?.status === "ERROR" || !payload?.data?.valid) {
          setErrorMessage(
            getSafeUiErrorMessage(
              payload?.message || payload?.error,
              "This reset link is invalid or has expired."
            )
          );
          setStatus("invalid");
          return;
        }
        setUsername(typeof payload.data.username === "string" ? payload.data.username : "");
        setMaskedEmail(typeof payload.data.maskedEmail === "string" ? payload.data.maskedEmail : "");
        setStatus("ready");
      } catch {
        setErrorMessage("Unable to verify your reset link right now. Please try again shortly.");
        setStatus("invalid");
      }
    };

    validate();
  }, [token]);

  const hasMinLength = newPassword.length >= 8;
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleResetSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage("");

    if (!hasMinLength) {
      setErrorMessage("Please choose a password that is at least 8 characters long.");
      return;
    }
    if (!passwordsMatch) {
      setErrorMessage("Both passwords do not match. Please re-type them carefully.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/backend/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const payload = await parseJsonSafely(res);
      if (!res.ok || payload?.status === "ERROR") {
        setErrorMessage(
          getSafeUiErrorMessage(
            payload?.message || payload?.error,
            "Failed to update password. Please request a new reset link."
          )
        );
        return;
      }
      setStatus("success");
    } catch {
      setErrorMessage("Unable to save your password right now. Please try again shortly.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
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

      {status === "validating" && (
        <div className="flex flex-col items-center text-center py-10">
          <Loader2 size={36} className="animate-spin text-[#1c5ba9] mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-1">Checking Your Reset Link</h2>
          <p className="text-sm text-gray-500">Please wait a moment...</p>
        </div>
      )}

      {status === "invalid" && (
        <div className="flex flex-col">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
            <AlertCircle size={28} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Reset Link Unavailable</h2>
          <p className="text-sm text-gray-600 leading-relaxed mb-5">{errorMessage}</p>

          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-6 text-xs text-gray-600 space-y-1.5">
            <p className="font-bold text-gray-800">Why did this happen?</p>
            <p>For your security, password reset links expire after 30 minutes and can only be used once.</p>
          </div>

          <div className="flex flex-col gap-3">
            <Link
              href="/?view=forgot"
              className="w-full py-3 bg-[#1c5ba9] hover:bg-[#154682] text-white rounded text-xs font-bold uppercase tracking-wide text-center shadow transition-colors"
            >
              Request a New Reset Link
            </Link>
            <Link
              href="/"
              className="w-full py-3 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded text-xs font-bold uppercase tracking-wide text-center transition-colors flex items-center justify-center gap-1.5"
            >
              <ArrowLeft size={14} />
              Back to Login
            </Link>
          </div>
        </div>
      )}

      {status === "ready" && (
        <div className="flex flex-col">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1c5ba9] flex items-center justify-center mb-4">
            <KeyRound size={24} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-1">Create New Password</h2>
          <p className="text-sm text-gray-500 mb-5">
            Setting a new password for{" "}
            <span className="font-bold text-gray-800">{username}</span>
            {maskedEmail ? ` (${maskedEmail})` : ""}.
          </p>

          <form onSubmit={handleResetSubmit} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-password" className="text-xs font-bold text-gray-600 uppercase tracking-wide">
                New Password
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  className="w-full px-4 py-3 pr-12 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  tabIndex={-1}
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="confirm-password" className="text-xs font-bold text-gray-600 uppercase tracking-wide">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  autoComplete="new-password"
                  className="w-full px-4 py-3 pr-12 rounded border border-gray-300 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#1c5ba9] focus:border-transparent transition-all outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Plain-English Live Checklist */}
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-1.5 text-xs">
              <div className={`flex items-center gap-2 ${hasMinLength ? "text-emerald-700 font-semibold" : "text-gray-500"}`}>
                <Check size={14} className={hasMinLength ? "text-emerald-600" : "text-gray-400"} />
                <span>At least 8 characters long</span>
              </div>
              <div className={`flex items-center gap-2 ${passwordsMatch ? "text-emerald-700 font-semibold" : "text-gray-500"}`}>
                <Check size={14} className={passwordsMatch ? "text-emerald-600" : "text-gray-400"} />
                <span>Both passwords match</span>
              </div>
            </div>

            {errorMessage && (
              <div className="text-red-600 text-sm font-medium p-3 bg-red-50 border border-red-200 rounded-lg">
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full py-3.5 text-white text-sm font-bold rounded shadow-lg transition-all uppercase tracking-wide cursor-pointer ${
                isSubmitting
                  ? "bg-[#1c5ba9]/70 cursor-not-allowed"
                  : "bg-[#1c5ba9] hover:bg-[#154682] active:scale-[0.98]"
              }`}
            >
              {isSubmitting ? "Saving Password..." : "Save New Password"}
            </button>
          </form>
        </div>
      )}

      {status === "success" && (
        <div className="flex flex-col">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
            <CheckCircle2 size={30} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Password Reset Complete!</h2>
          <p className="text-sm text-gray-600 leading-relaxed mb-6">
            Your new password has been saved. You can now return to the login screen and sign in.
          </p>
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="w-full py-3.5 bg-[#1c5ba9] hover:bg-[#154682] text-white rounded text-sm font-bold uppercase tracking-wide shadow-lg transition-colors cursor-pointer"
          >
            Go to Sign In
          </button>
        </div>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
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

        {/* Right 40% Panel */}
        <div className="w-full lg:w-[40%] flex flex-col justify-center items-center p-6 sm:p-8 lg:p-14 bg-white relative z-10 shadow-[-10px_0_30px_rgba(0,0,0,0.05)]">
          <Suspense
            fallback={
              <div className="flex items-center gap-2 text-gray-500 text-sm">
                <Loader2 size={20} className="animate-spin text-[#1c5ba9]" />
                Loading...
              </div>
            }
          >
            <ResetPasswordContent />
          </Suspense>
        </div>
      </main>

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
