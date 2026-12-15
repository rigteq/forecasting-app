"use client";

import React, { useEffect, useState } from "react";
import api from "@/utils/api";
import { toast } from "react-toastify";
import { getSafeUiErrorMessage } from "@/utils/safeErrors";
import {
  Mail,
  ShieldCheck,
  CalendarDays,
  Clock3,
  KeyRound,
  Lock,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldAlert,
  Send,
  X
} from "lucide-react";

type ProfileData = {
  id: string;
  username: string;
  email: string;
  role: string;
  forecastDays: number;
  transitTime: number;
  isValid: boolean;
  hasPin?: boolean;
  twoFactorEnabled?: boolean;
  createdBy?: string;
  createdDate: string;
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [editData, setEditData] = useState({
    username: "",
    email: "",
    password: "",
    pin: "",
    removePin: false,
  });

  // 2FA State
  const [twoFaStep, setTwoFaStep] = useState<"idle" | "verify-otp" | "confirm-disable">("idle");
  const [twoFaOtp, setTwoFaOtp] = useState("");
  const [twoFaMaskedEmail, setTwoFaMaskedEmail] = useState("");
  const [twoFaLoading, setTwoFaLoading] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get("/api/auth/profile");
        const profileData = res.data?.data ?? res.data;
        setProfile(profileData);
      } catch (error) {
        console.error("Failed to load profile", error);
        toast.error("Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleEdit = () => {
    setEditData({
      username: profile?.username || "",
      email: profile?.email || "",
      password: "",
      pin: "",
      removePin: false,
    });
    setShowPassword(false);
    setShowPin(false);
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!profile) return;

    const trimmedEmail = editData.email.trim();
    if (!trimmedEmail || !/^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(trimmedEmail)) {
      toast.error("Please enter a valid email address");
      return;
    }

    if (editData.password && editData.password.length < 8) {
      toast.error("New password must be at least 8 characters long");
      return;
    }

    if (!editData.removePin && editData.pin && !/^\d{4}$/.test(editData.pin)) {
      toast.error("Login PIN must be exactly 4 digits");
      return;
    }

    setIsSaving(true);
    try {
      const res = await api.put(`/api/auth/user/${profile.id}`, {
        username: editData.username.trim(),
        email: trimmedEmail,
        password: editData.password || undefined,
        pin: !editData.removePin && editData.pin ? editData.pin : undefined,
        removePin: editData.removePin || undefined,
      });
      const updated = res.data?.data ?? res.data;
      if (updated) {
        setProfile(updated);
      } else {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                username: editData.username.trim(),
                email: trimmedEmail,
                hasPin: editData.removePin ? false : editData.pin ? true : prev.hasPin,
              }
            : null
        );
      }
      setIsEditing(false);
      toast.success("Profile & security settings updated");
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(getSafeUiErrorMessage(msg, "Failed to update profile. Please try again."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendEnable2faOtp = async () => {
    setTwoFaLoading(true);
    try {
      const res = await api.post("/api/auth/2fa/enable/send-otp");
      const data = res.data?.data;
      setTwoFaMaskedEmail(data?.maskedEmail || profile?.email || "your email");
      setTwoFaOtp("");
      setTwoFaStep("verify-otp");
      toast.info("Verification code sent to your email");
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(getSafeUiErrorMessage(msg, "Could not send verification code. Please try again."));
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleVerifyEnable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(twoFaOtp.trim())) {
      toast.error("Please enter the 6-digit verification code from your email");
      return;
    }

    setTwoFaLoading(true);
    try {
      await api.post("/api/auth/2fa/enable/verify", { otp: twoFaOtp.trim() });
      setProfile((prev) => (prev ? { ...prev, twoFactorEnabled: true } : null));
      setTwoFaStep("idle");
      setTwoFaOtp("");
      toast.success("Two-Factor Authentication is now enabled!");
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(getSafeUiErrorMessage(msg, "Invalid verification code. Please try again."));
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleDisable2fa = async () => {
    setTwoFaLoading(true);
    try {
      await api.post("/api/auth/2fa/disable");
      setProfile((prev) => (prev ? { ...prev, twoFactorEnabled: false } : null));
      setTwoFaStep("idle");
      toast.success("Two-Factor Authentication has been disabled");
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(getSafeUiErrorMessage(msg, "Failed to disable Two-Factor Authentication."));
    } finally {
      setTwoFaLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <Loader2 className="animate-spin text-[#1c5ba9]" size={40} />
      </div>
    );
  }

  const is2faEnabled = Boolean(profile?.twoFactorEnabled);

  return (
    <main className="flex-grow p-4 sm:p-6 w-full max-w-[1200px] mx-auto flex flex-col gap-5">
      {/* PROFILE & CREDENTIALS CARD */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 sm:p-6">
        {/* TOP SECTION */}
        <div className="flex flex-col md:flex-row items-center gap-6 mb-6 pb-6 border-b border-gray-100">
          <div className="w-20 h-20 bg-gray-100 rounded-2xl flex items-center justify-center text-3xl text-[#1c5ba9] font-black shadow-inner uppercase shrink-0">
            {profile?.username?.slice(0, 2)}
          </div>

          <div className="flex-grow text-center md:text-left min-w-0">
            {isEditing ? (
              <input
                type="text"
                className="text-2xl font-bold text-gray-900 border border-gray-300 rounded px-3 py-1 w-full max-w-xs mb-2 focus:ring-2 focus:ring-[#1c5ba9] outline-none"
                value={editData.username}
                onChange={(e) => setEditData({ ...editData, username: e.target.value })}
              />
            ) : (
              <h2 className="text-2xl font-bold text-gray-900 mb-2 truncate">{profile?.username}</h2>
            )}

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <ShieldCheck size={16} className="text-[#1c5ba9]" />
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white bg-green-600 tracking-wide uppercase">
                {profile?.role === "ROLE_ADMIN" || profile?.role === "ADMIN" ? "ADMIN" : "USER"}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide ${
                  is2faEnabled ? "bg-blue-50 text-[#1c5ba9] border border-blue-200" : "bg-gray-100 text-gray-600"
                }`}
              >
                2FA: {is2faEnabled ? "ON" : "OFF"}
              </span>
            </div>
          </div>
        </div>

        {/* DETAILS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
          {/* EMAIL */}
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-2">
              <Mail size={14} className="text-[#1c5ba9]" />
              Email Address
            </label>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-semibold text-gray-800">
              {isEditing ? (
                <input
                  type="email"
                  className="w-full bg-white border border-gray-300 rounded px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-[#1c5ba9]"
                  value={editData.email}
                  onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                />
              ) : (
                <span className="break-all">{profile?.email}</span>
              )}
            </div>
          </div>

          {/* LOGIN PIN STATUS / EDITOR */}
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-2">
              <KeyRound size={14} className="text-[#1c5ba9]" />
              4-Digit Login PIN
            </label>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-semibold text-gray-800">
              {isEditing ? (
                <div className="space-y-2">
                  <div className="relative">
                    <input
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={4}
                      disabled={editData.removePin}
                      placeholder={
                        editData.removePin
                          ? "PIN will be removed"
                          : profile?.hasPin
                            ? "Enter new 4 digits (or leave blank)"
                            : "Set a 4-digit PIN (e.g. 1234)"
                      }
                      className="w-full bg-white border border-gray-300 rounded px-2.5 py-1.5 pr-9 outline-none focus:ring-2 focus:ring-[#1c5ba9] font-mono tracking-widest disabled:bg-gray-100 disabled:text-gray-400"
                      value={editData.pin}
                      onChange={(e) =>
                        setEditData({
                          ...editData,
                          pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                        })
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      tabIndex={-1}
                    >
                      {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {profile?.hasPin && (
                    <label className="flex items-center gap-2 text-xs font-medium text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editData.removePin}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            removePin: e.target.checked,
                            pin: e.target.checked ? "" : editData.pin,
                          })
                        }
                        className="rounded border-gray-300 text-[#1c5ba9]"
                      />
                      <span>Remove existing 4-digit PIN</span>
                    </label>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span>{profile?.hasPin ? "Configured (••••)" : "Not Set"}</span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      profile?.hasPin ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {profile?.hasPin ? "Active" : "Optional"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* PASSWORD EDITOR (VISIBLE WHEN EDITING) */}
          {isEditing && (
            <div>
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-2">
                <Lock size={14} className="text-[#1c5ba9]" />
                New Password
              </label>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-semibold text-gray-800">
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Leave blank to keep current password"
                    className="w-full bg-white border border-gray-300 rounded px-2.5 py-1.5 pr-9 outline-none focus:ring-2 focus:ring-[#1c5ba9]"
                    value={editData.password}
                    onChange={(e) => setEditData({ ...editData, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 font-normal mt-1.5">Minimum 8 characters if changing password.</p>
              </div>
            </div>
          )}

          {/* FORECAST DAYS */}
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-2">
              <CalendarDays size={14} className="text-[#1c5ba9]" />
              Forecast Days
            </label>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-semibold text-gray-800">
              {profile?.forecastDays} Days
            </div>
          </div>

          {/* TRANSIT TIME */}
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-2">
              <Clock3 size={14} className="text-[#1c5ba9]" />
              Transit Time
            </label>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-semibold text-gray-800">
              {profile?.transitTime} Days
            </div>
          </div>

          {/* CREATED DATE */}
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-2">
              <CalendarDays size={14} className="text-[#1c5ba9]" />
              Created Date
            </label>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-semibold text-gray-800">
              {profile?.createdDate
                ? new Date(profile.createdDate).toLocaleDateString("en-GB").split("/").join("-")
                : "-"}
            </div>
          </div>
        </div>

        {/* BUTTONS */}
        <div className="mt-10 flex flex-col sm:flex-row justify-end gap-3 border-t border-gray-100 pt-6">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="w-full sm:w-auto px-6 py-2.5 bg-[#1c5ba9] text-white rounded-lg font-semibold hover:bg-[#154682] transition-all shadow text-center cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isSaving && <Loader2 size={16} className="animate-spin" />}
                {isSaving ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                disabled={isSaving}
                className="w-full sm:w-auto px-6 py-2.5 border border-gray-300 text-gray-600 rounded-lg font-semibold hover:bg-gray-50 transition-all text-center cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleEdit}
              className="w-full sm:w-auto px-6 py-2.5 bg-[#1c5ba9] text-white rounded-lg font-semibold hover:bg-[#154682] transition-all shadow text-center cursor-pointer"
            >
              Edit Profile &amp; PIN
            </button>
          )}
        </div>
      </div>

      {/* TWO-FACTOR AUTHENTICATION (2FA) SETTINGS CARD */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`p-3 rounded-xl shrink-0 ${
                is2faEnabled ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-[#1c5ba9]"
              }`}
            >
              {is2faEnabled ? <CheckCircle2 size={24} /> : <ShieldAlert size={24} />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h3 className="text-lg font-bold text-gray-900">Two-Factor Authentication (2FA)</h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                    is2faEnabled
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {is2faEnabled ? "Enabled" : "Off (Default)"}
                </span>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed">
                {is2faEnabled
                  ? `Your account is protected. A 6-digit verification code is sent to ${profile?.email} every time you sign in.`
                  : `Add an extra layer of security. When turned on, you will first verify your email (${profile?.email || "your email"}) with an OTP code, and enter an email OTP on every new login.`}
              </p>
            </div>
          </div>

          {twoFaStep === "idle" && (
            <div className="shrink-0">
              {is2faEnabled ? (
                <button
                  type="button"
                  onClick={() => setTwoFaStep("confirm-disable")}
                  className="w-full sm:w-auto px-5 py-2.5 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer"
                >
                  Turn Off 2FA
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSendEnable2faOtp}
                  disabled={twoFaLoading}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#1c5ba9] hover:bg-[#154682] text-white rounded-lg text-xs font-bold uppercase tracking-wide shadow transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {twoFaLoading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  {twoFaLoading ? "Sending OTP..." : "Turn On 2FA"}
                </button>
              )}
            </div>
          )}
        </div>

        {/* STEP: VERIFY EMAIL OTP TO ENABLE 2FA */}
        {twoFaStep === "verify-otp" && (
          <form
            onSubmit={handleVerifyEnable2fa}
            className="mt-5 pt-5 border-t border-gray-100 bg-blue-50/50 rounded-xl p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h4 className="text-sm font-bold text-gray-900">Verify Your Email to Enable 2FA</h4>
                <p className="text-xs text-gray-600 mt-0.5">
                  We sent a 6-digit verification code to{" "}
                  <span className="font-semibold text-gray-900">{twoFaMaskedEmail}</span>.
                  Enter it below to activate Two-Factor Authentication.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTwoFaStep("idle")}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
                aria-label="Cancel 2FA setup"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={twoFaOtp}
                onChange={(e) => setTwoFaOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                className="w-full sm:w-56 px-4 py-2.5 bg-white border border-gray-300 rounded-lg font-mono text-lg tracking-[0.35em] text-center outline-none focus:ring-2 focus:ring-[#1c5ba9]"
                autoFocus
              />
              <button
                type="submit"
                disabled={twoFaLoading}
                className="px-5 py-2.5 bg-[#1c5ba9] hover:bg-[#154682] text-white rounded-lg text-xs font-bold uppercase tracking-wide shadow transition-colors cursor-pointer disabled:opacity-60"
              >
                {twoFaLoading ? "Verifying..." : "Verify & Enable 2FA"}
              </button>
              <button
                type="button"
                onClick={handleSendEnable2faOtp}
                disabled={twoFaLoading}
                className="px-4 py-2.5 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                Resend Code
              </button>
            </div>
          </form>
        )}

        {/* STEP: CONFIRM DISABLE 2FA */}
        {twoFaStep === "confirm-disable" && (
          <div className="mt-5 pt-5 border-t border-gray-100 bg-red-50/60 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold text-gray-900">Turn off Two-Factor Authentication?</h4>
              <p className="text-xs text-gray-600 mt-0.5">
                You will no longer be asked for an email OTP code when signing in. You can turn it back on anytime.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTwoFaStep("idle")}
                disabled={twoFaLoading}
                className="px-4 py-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDisable2fa}
                disabled={twoFaLoading}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold uppercase tracking-wide cursor-pointer disabled:opacity-60"
              >
                {twoFaLoading ? "Disabling..." : "Yes, Turn Off"}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
