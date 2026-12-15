"use client";

import React, { useState, useEffect } from "react";
import api from "@/utils/api";
import { getSafeUiErrorMessage } from "@/utils/safeErrors";
import { toast } from "react-toastify";

import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Info, Save, CheckCircle2 } from "lucide-react";


export default function ClientDashboard() {
  const params = useParams();
  const id = params?.id as string;
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [clientName, setClientName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [hasPin, setHasPin] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [isValid, setIsValid] = useState(true);

  // Client specific default values
  const [forecastDays, setForecastDays] = useState("15");
  const [transitTime, setTransitTime] = useState("7");



  const fetchClient = async () => {
    const token = localStorage.getItem("accessToken");

    try {
      const res = await api.get(`/api/auth/user?id=${id}`);
      const data = res.data?.data ?? res.data;

      setClientName(data.username || "");
      setEmail(data.email || "");
      setHasPin(Boolean(data.hasPin));
      setTwoFactorEnabled(Boolean(data.twoFactorEnabled));
      setIsValid(data.isValid !== false);
      setForecastDays(String(data.forecastDays || 15));
      setTransitTime(String(data.transitTime || 7));
      setLoading(false);
    } catch (error) {
      toast.error("Failed to load client data");
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (pin && !/^\d{4}$/.test(pin)) {
      toast.error("Login PIN must be exactly 4 digits");
      return;
    }

    try {
      await api.put(
        `/api/auth/user/${id}`,
        {
          username: clientName,
          email: email,
          password: password || undefined,
          pin: pin || undefined,
          isValid: isValid,
          forecastDays: parseInt(forecastDays),
          transitTime: parseInt(transitTime),
        }
      );

      if (pin) {
        setHasPin(true);
        setPin("");
      }
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);

    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(getSafeUiErrorMessage(msg, "Failed to update client"));
    }
  };

  useEffect(() => {
    fetchClient();
  }, [id]);


  return (
    <main className="flex-grow p-6 w-full max-w-[1400px] mx-auto flex flex-col gap-6">
      {/* Back button and page status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <Link
          href="/dashboard/clients"
          className="flex items-center justify-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded hover:bg-gray-50 text-sm font-bold text-gray-700 transition-colors shadow-sm w-full sm:w-auto"
        >
          <ChevronLeft size={16} />
          Back to Clients
        </Link>
        <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
          <span className="text-gray-500 font-bold uppercase text-[10px] tracking-widest">Viewing Client Settings:</span>
          <span className="px-3 py-1 bg-blue-50 text-[#1c5ba9] rounded font-black text-sm uppercase ring-1 ring-blue-100">
            {clientName}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 flex flex-col gap-4">
          <div className="bg-blue-50/50 text-[#1c5ba9] px-4 py-3 rounded border-l-4 border-blue-500 font-bold text-sm flex items-center gap-3">
            <Info size={18} className="text-[#1c5ba9] shrink-0" />
          </div>

          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 mt-2">
            <div className="flex items-center mb-6">
              <h2 className="text-xl font-bold text-[#1c5ba9] whitespace-nowrap uppercase tracking-wide">Edit Configuration</h2>
              <div className="ml-4 h-[1px] bg-gray-200 flex-grow"></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-8">
              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-gray-500 uppercase tracking-widest px-1">Forecast Days</label>
                <select
                  value={forecastDays}
                  onChange={(e) => setForecastDays(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-300 rounded px-4 py-3 font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#1c5ba9]/50 transition-all cursor-pointer shadow-sm"
                >
                  <option value="7">7 Days</option>
                  <option value="10">10 Days</option>
                  <option value="15">15 Days</option>
                  <option value="21">21 Days</option>
                  <option value="30">30 Days</option>
                </select>
                <p className="text-[10px] text-gray-400 font-medium italic mt-1 px-1">Used to calculate target inventory levels.</p>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-gray-500 uppercase tracking-widest px-1">Transit Time</label>
                <select
                  value={transitTime}
                  onChange={(e) => setTransitTime(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-300 rounded px-4 py-3 font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#1c5ba9]/50 transition-all cursor-pointer shadow-sm"
                >
                  <option value="3">3 Days</option>
                  <option value="5">5 Days</option>
                  <option value="7">7 Days</option>
                  <option value="10">10 Days</option>
                  <option value="14">14 Days</option>
                </select>
                <p className="text-[10px] text-gray-400 font-medium italic mt-1 px-1">Account for vendor delivery schedules.</p>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-gray-500 uppercase tracking-widest px-1">Username</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-300 rounded px-4 py-3 font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#1c5ba9]/50 transition-all shadow-sm"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-gray-500 uppercase tracking-widest px-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-300 rounded px-4 py-3 font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#1c5ba9]/50 transition-all shadow-sm"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-gray-500 uppercase tracking-widest px-1">Password</label>
                <input
                  type="password"
                  placeholder="Leave blank to keep same"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-300 rounded px-4 py-3 font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#1c5ba9]/50 transition-all shadow-sm"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-gray-500 uppercase tracking-widest px-1">
                  4-Digit Login PIN ({hasPin ? "Set" : "Not Set"})
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder={hasPin ? "Enter 4 digits to update PIN" : "Set 4-digit PIN (optional)"}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="w-full bg-gray-50 border border-gray-300 rounded px-4 py-3 font-mono font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#1c5ba9]/50 transition-all shadow-sm"
                />
                <p className="text-[10px] text-gray-400 font-medium italic mt-1 px-1">
                  2FA Status: {twoFactorEnabled ? "Enabled by user" : "Off"}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-gray-500 uppercase tracking-widest px-1">Is Active</label>
                <select
                  value={isValid ? "true" : "false"}
                  onChange={(e) => setIsValid(e.target.value === "true")}
                  className="w-full bg-gray-50 border border-gray-300 rounded px-4 py-3 font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#1c5ba9]/50 transition-all cursor-pointer shadow-sm"
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>
            </div>

            <div className="mt-12 flex justify-center pt-8 border-t border-gray-100">
              <button
                onClick={handleSave}
                className={`flex items-center gap-3 px-12 py-3.5 transition-all duration-500 font-black text-sm uppercase tracking-widest rounded shadow-lg ${isSaved
                  ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-100 scale-95"
                  : "bg-[#1c5ba9] text-white hover:bg-[#154682] shadow-blue-100"
                  }`}
              >
                {isSaved ? <CheckCircle2 size={18} /> : <Save size={18} />}
                {isSaved ? "Settings Updated" : "Save All Configuration"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
