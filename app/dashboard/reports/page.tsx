"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import {
  BarChart3,
  TrendingUp,
  Download,
  Package,
  RefreshCw,
  Loader2,
  DollarSign,
  AlertCircle,
  ArrowRight
} from "lucide-react";
import Link from "next/link";
import api from "@/utils/api";
import { toast } from "react-toastify";
import Pagination from "@/components/Pagination";

type ForecastResultDto = {
  partNumber: string;
  description: string;
  salesUnit: number;
  orderQty: number;
  price?: number;
  value?: number;
  category: string;
};

type ForecastHistory = {
  id: string;
  jobId: string;
  status?: string;
  errorMessage?: string;
  createdDate: string;
  username?: string;
  forecastData?: ForecastResultDto[];
};

function formatCompactInr(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return "₹0";
  if (val >= 1e7) return `₹${(val / 1e7).toFixed(1)}Cr`;
  if (val >= 1e5) return `₹${(val / 1e5).toFixed(1)}L`;
  if (val >= 1e3) return `₹${(val / 1e3).toFixed(1)}K`;
  return `₹${Math.round(val)}`;
}

export default function ReportsPage() {
  const [histories, setHistories] = useState<ForecastHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [hoveredJobId, setHoveredJobId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [runPage, setRunPage] = useState(1);
  const [runPageSize, setRunPageSize] = useState(10);

  const fetchHistory = useCallback(async () => {
    try {
      const token = localStorage.getItem("accessToken");
      const res = await api.get("/api/forecast/history", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const responseData = res.data;
      const historyData = responseData?.data ?? responseData;
      const valid = Array.isArray(historyData) ? historyData : [];
      setHistories(valid);
      setSelectedJobId((prev) => {
        if (prev) return prev;
        if (valid.length > 0) {
          const latestCompleted = valid.find((h: ForecastHistory) => h.status === "COMPLETED") || valid[0];
          return latestCompleted.jobId;
        }
        return "";
      });
    } catch (error) {
      console.error("Failed to load history for reports", error);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const role = localStorage.getItem("role");
    if (role === "ROLE_ADMIN" || role === "ADMIN") {
      setIsAdmin(true);
    }
    fetchHistory();
  }, [fetchHistory]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchHistory();
  };

  // Completed histories sorted oldest to newest for chronological trend charting
  const completedRuns = useMemo(() => {
    return histories
      .filter(h => h.status === "COMPLETED" && Array.isArray(h.forecastData) && h.forecastData.length > 0)
      .sort((a, b) => new Date(a.createdDate).getTime() - new Date(b.createdDate).getTime());
  }, [histories]);

  // Aggregate stats per run
  const runSummaries = useMemo(() => {
    return completedRuns.map(run => {
      const data = run.forecastData || [];
      const totalParts = data.length;
      const totalQty = data.reduce((sum, item) => sum + (item.orderQty || 0), 0);
      const totalValue = data.reduce((sum, item) => sum + (item.value || (item.orderQty || 0) * (item.price || 0)), 0);

      const catA = data.filter(i => (i.category || "C") === "A");
      const catB = data.filter(i => (i.category || "C") === "B");
      const catC = data.filter(i => (i.category || "C") === "C");

      const qtyA = catA.reduce((sum, i) => sum + (i.orderQty || 0), 0);
      const qtyB = catB.reduce((sum, i) => sum + (i.orderQty || 0), 0);
      const qtyC = catC.reduce((sum, i) => sum + (i.orderQty || 0), 0);

      const valA = catA.reduce((sum, i) => sum + (i.value || (i.orderQty || 0) * (i.price || 0)), 0);
      const valB = catB.reduce((sum, i) => sum + (i.value || (i.orderQty || 0) * (i.price || 0)), 0);
      const valC = catC.reduce((sum, i) => sum + (i.value || (i.orderQty || 0) * (i.price || 0)), 0);

      return {
        jobId: run.jobId,
        id: run.id,
        createdDate: run.createdDate,
        username: run.username,
        totalParts,
        totalQty,
        totalValue,
        qtyA,
        qtyB,
        qtyC,
        valA,
        valB,
        valC,
        countA: catA.length,
        countB: catB.length,
        countC: catC.length,
      };
    });
  }, [completedRuns]);

  // Currently inspected run
  const activeRun = useMemo(() => {
    if (!selectedJobId) {
      return completedRuns.length > 0 ? completedRuns[completedRuns.length - 1] : null;
    }
    return completedRuns.find(r => r.jobId === selectedJobId) || (completedRuns.length > 0 ? completedRuns[completedRuns.length - 1] : null);
  }, [completedRuns, selectedJobId]);

  const activeRunSummary = useMemo(() => {
    if (!activeRun) return null;
    return runSummaries.find(s => s.jobId === activeRun.jobId) || null;
  }, [activeRun, runSummaries]);

  const inspectedChartSummary = useMemo(() => {
    if (hoveredJobId) {
      const hovered = runSummaries.find(s => s.jobId === hoveredJobId);
      if (hovered) return hovered;
    }
    return activeRunSummary;
  }, [hoveredJobId, runSummaries, activeRunSummary]);

  // Top 5 highest order quantity parts in active run (A -> B -> C order)
  const topParts = useMemo(() => {
    if (!activeRun || !Array.isArray(activeRun.forecastData)) return [];
    return [...activeRun.forecastData]
      .sort((a, b) => {
        const qtyDiff = (b.orderQty || 0) - (a.orderQty || 0);
        if (qtyDiff !== 0) return qtyDiff;
        return (b.value || 0) - (a.value || 0);
      })
      .slice(0, 5);
  }, [activeRun]);

  // Trend Chart Math
  const maxTrendValue = useMemo(() => {
    if (runSummaries.length === 0) return 1;
    const max = Math.max(...runSummaries.map(r => r.totalValue));
    return max > 0 ? max : 1;
  }, [runSummaries]);

  // Newest-first summaries for table display
  const tableSummaries = useMemo(() => {
    return [...runSummaries].reverse();
  }, [runSummaries]);

  // CSV Export of Run Summaries
  const exportSummaryCsv = () => {
    if (runSummaries.length === 0) {
      toast.info("No data available to export");
      return;
    }
    const headers = [
      "Job ID,Date,User,Total Parts,Total Quantity,Total Order Value (INR),Category A Qty,Category B Qty,Category C Qty,Category A Value,Category B Value,Category C Value"
    ];
    const rows = runSummaries.map(r => [
      `"${r.jobId.slice(0, 8)}"`,
      `"${new Date(r.createdDate).toLocaleDateString("en-IN")}"`,
      `"${r.username || "Self"}"`,
      r.totalParts,
      r.totalQty,
      r.totalValue.toFixed(2),
      r.qtyA,
      r.qtyB,
      r.qtyC,
      r.valA.toFixed(2),
      r.valB.toFixed(2),
      r.valC.toFixed(2)
    ].join(","));

    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `forecast_reports_summary_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Summary report exported successfully");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex items-center gap-2 text-gray-500 text-sm">
          <Loader2 size={20} className="animate-spin text-[#1c5ba9]" />
          Loading analytics & live reports...
        </div>
      </div>
    );
  }

  // 0 Histories Empty State
  if (histories.length === 0 || completedRuns.length === 0) {
    return (
      <main className="flex-grow p-4 sm:p-6 w-full max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
          <div className="flex items-center gap-3 min-w-0">
            <BarChart3 size={28} className="text-[#1c5ba9] shrink-0" />
            <h1 className="text-2xl font-black text-gray-900 tracking-tight truncate">Analytics & Reports</h1>
          </div>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer shrink-0"
          >
            <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8 sm:p-12 text-center max-w-xl mx-auto mt-6">
          <div className="w-16 h-16 bg-blue-50 text-[#1c5ba9] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <TrendingUp size={32} />
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-2">No Forecast History Available</h2>
          <p className="text-sm text-gray-500 mb-6">
            Run your first forecast from the dashboard to generate real-time replenishment trends, order value analytics, and ABC categorization reports.
          </p>
          <Link
            href={isAdmin ? "/dashboard" : "/user-dashboard"}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1c5ba9] hover:bg-[#154682] text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
          >
            <span>Go to Dashboard</span>
            <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-grow p-4 sm:p-6 w-full max-w-[1200px] mx-auto">
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div className="flex items-center gap-3 min-w-0">
          <BarChart3 size={28} className="text-[#1c5ba9] shrink-0" />
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight truncate">Analytics & Reports</h1>
            <p className="text-xs text-gray-500">Live analytics derived from your recent {completedRuns.length} forecast history run(s)</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto shrink-0">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3 py-2 border border-gray-300 rounded-lg shadow-sm text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </button>
          <button
            onClick={exportSummaryCsv}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 bg-[#1c5ba9] rounded-lg shadow text-xs font-bold text-white hover:bg-[#154682] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download size={14} /> Export Summary (CSV)
          </button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      {activeRunSummary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm min-w-0 flex flex-col justify-between">
            <div className="flex justify-between items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider truncate">Total Order Value</span>
              <div className="p-2 bg-blue-50 text-[#1c5ba9] rounded-lg shrink-0">
                <DollarSign size={16} />
              </div>
            </div>
            <div
              className="text-xl xl:text-2xl font-black text-gray-900 truncate tabular-nums"
              title={`₹${activeRunSummary.totalValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            >
              ₹{activeRunSummary.totalValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-[11px] text-gray-500 mt-1 truncate">For Run {activeRunSummary.jobId.slice(0, 8).toUpperCase()}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm min-w-0 flex flex-col justify-between">
            <div className="flex justify-between items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider truncate">Parts to Replenish</span>
              <div className="p-2 bg-green-50 text-green-600 rounded-lg shrink-0">
                <Package size={16} />
              </div>
            </div>
            <div className="text-xl xl:text-2xl font-black text-gray-900 truncate tabular-nums">
              {activeRunSummary.totalParts.toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-gray-500 mt-1 truncate">Unique part numbers</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm min-w-0 flex flex-col justify-between">
            <div className="flex justify-between items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider truncate">Total Quantity</span>
              <div className="p-2 bg-purple-50 text-purple-600 rounded-lg shrink-0">
                <TrendingUp size={16} />
              </div>
            </div>
            <div className="text-xl xl:text-2xl font-black text-gray-900 truncate tabular-nums">
              {activeRunSummary.totalQty.toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-gray-500 mt-1 truncate">Total aggregate units</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm min-w-0 flex flex-col justify-between">
            <div className="flex justify-between items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider truncate">Category A Qty Share</span>
              <div className="p-2 bg-red-50 text-red-600 rounded-lg shrink-0">
                <AlertCircle size={16} />
              </div>
            </div>
            <div className="text-xl xl:text-2xl font-black text-gray-900 truncate tabular-nums">
              {activeRunSummary.totalQty > 0 ? ((activeRunSummary.qtyA / activeRunSummary.totalQty) * 100).toFixed(1) : "0.0"}%
            </div>
            <p className="text-[11px] text-gray-500 mt-1 truncate" title={`${activeRunSummary.countA} High-Quantity Priority Parts`}>
              {activeRunSummary.countA} High-Qty Priority Parts
            </p>
          </div>
        </div>
      )}

      {/* CHARTS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* CHART 1: Historical Forecast Order Value Trend */}
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 sm:p-6 flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-gray-900 truncate">Historical Forecast Order Value</h2>
              <p className="text-xs text-gray-400">Order value progression across completed forecast runs</p>
            </div>
            <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100 shrink-0 whitespace-nowrap">
              {runSummaries.length} Run{runSummaries.length > 1 ? "s" : ""}
            </span>
          </div>

          {/* Stable In-Bounds Inspected Run Readout */}
          {inspectedChartSummary && (
            <div className="bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-2 mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono font-bold text-[#1c5ba9] shrink-0">
                  #{inspectedChartSummary.jobId.slice(0, 8).toUpperCase()}
                </span>
                <span className="text-gray-500 truncate">
                  {new Date(inspectedChartSummary.createdDate).toLocaleString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                  })}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                <span className="font-bold text-gray-900">
                  ₹{inspectedChartSummary.totalValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </span>
                <span className="text-gray-500">
                  {inspectedChartSummary.totalQty.toLocaleString("en-IN")} units
                </span>
              </div>
            </div>
          )}

          {/* Bounded Chart Container: Fixed Y-Axis + Scrollable Bar Track */}
          <div className="w-full flex items-stretch min-w-0">
            {/* Pinned Y-Axis Labels */}
            <div className="w-14 sm:w-16 shrink-0 flex flex-col justify-between h-48 pr-2 text-right text-[10px] font-medium text-gray-400 select-none tabular-nums">
              <span className="leading-none">{formatCompactInr(maxTrendValue)}</span>
              <span className="leading-none">{formatCompactInr(maxTrendValue * 0.75)}</span>
              <span className="leading-none">{formatCompactInr(maxTrendValue * 0.5)}</span>
              <span className="leading-none">{formatCompactInr(maxTrendValue * 0.25)}</span>
              <span className="leading-none">₹0</span>
            </div>

            {/* Scrollable Bar & X-Axis Track */}
            <div className="flex-1 min-w-0 overflow-x-auto pb-1">
              <div className="min-w-full w-max">
                {/* Plot Area (Strictly bounded h-48, bars never exceed 100%) */}
                <div className="relative h-48 flex items-end gap-2 px-2 border-b border-l border-gray-200">
                  {/* Horizontal Gridlines aligned to 0/25/50/75/100% */}
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none z-0">
                    {[0, 1, 2, 3, 4].map((lineIdx) => (
                      <div
                        key={lineIdx}
                        className={`w-full ${lineIdx < 4 ? "border-t border-dashed border-gray-200" : ""}`}
                      />
                    ))}
                  </div>

                  {runSummaries.map((summary) => {
                    const rawPct = maxTrendValue > 0 ? (summary.totalValue / maxTrendValue) * 100 : 0;
                    const heightPct = Math.min(100, Math.max(summary.totalValue > 0 ? 4 : 2, Math.round(rawPct)));
                    const isSelected = activeRun?.jobId === summary.jobId;

                    return (
                      <button
                        type="button"
                        key={summary.jobId}
                        onClick={() => setSelectedJobId(summary.jobId)}
                        onMouseEnter={() => setHoveredJobId(summary.jobId)}
                        onMouseLeave={() => setHoveredJobId(null)}
                        aria-label={`Select forecast run ${summary.jobId.slice(0, 8)}`}
                        className="flex-1 min-w-[44px] max-w-[68px] h-full flex items-end justify-center group relative cursor-pointer z-10 focus:outline-none"
                      >
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-7 sm:w-9 rounded-t-md transition-all duration-200 ${
                            isSelected
                              ? "bg-[#1c5ba9] ring-2 ring-blue-300 ring-inset"
                              : "bg-blue-200 group-hover:bg-blue-400"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* X-Axis Labels Row (Outside Plot Area so Bars Never Overlap Labels) */}
                <div className="flex items-center gap-2 px-2 pt-2">
                  {runSummaries.map((summary) => {
                    const isSelected = activeRun?.jobId === summary.jobId;
                    const formattedDate = new Date(summary.createdDate).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short"
                    });

                    return (
                      <button
                        type="button"
                        key={`label-${summary.jobId}`}
                        onClick={() => setSelectedJobId(summary.jobId)}
                        className={`flex-1 min-w-[44px] max-w-[68px] text-[10px] text-center truncate cursor-pointer ${
                          isSelected ? "text-[#1c5ba9] font-bold" : "text-gray-500 font-medium"
                        }`}
                        title={formattedDate}
                      >
                        {formattedDate}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 pt-3 mt-2 border-t border-gray-100">
            <span>Click or hover any bar to inspect run details</span>
            <span className="font-medium tabular-nums">Max Value: ₹{maxTrendValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</span>
          </div>
        </div>

        {/* CHART 2: ABC Priority Category Breakdown */}
        {activeRunSummary && (
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 sm:p-6 flex flex-col justify-between min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-gray-900 truncate">ABC Pareto Category Breakdown</h2>
                <p className="text-xs text-gray-400 truncate">Order quantity & value split for Run {activeRunSummary.jobId.slice(0, 8).toUpperCase()}</p>
              </div>
            </div>

            <div className="space-y-4 my-auto">
              {/* Category A */}
              <div>
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0"></span>
                    <span className="font-bold text-gray-800">Category A (High Order Qty)</span>
                  </div>
                  <span className="font-mono font-bold text-gray-900 tabular-nums whitespace-nowrap">
                    {activeRunSummary.qtyA.toLocaleString("en-IN")} units
                    <span className="text-gray-400 font-normal ml-1">
                      ({activeRunSummary.totalQty > 0 ? ((activeRunSummary.qtyA / activeRunSummary.totalQty) * 100).toFixed(1) : "0.0"}%)
                    </span>
                  </span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-red-500 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, activeRunSummary.totalQty > 0 ? (activeRunSummary.qtyA / activeRunSummary.totalQty) * 100 : 0))}%` }}
                  ></div>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-[11px] text-gray-400 mt-1 tabular-nums">
                  <span>{activeRunSummary.countA} parts</span>
                  <span>Value: ₹{activeRunSummary.valA.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>

              {/* Category B */}
              <div>
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
                    <span className="font-bold text-gray-800">Category B (Medium Order Qty)</span>
                  </div>
                  <span className="font-mono font-bold text-gray-900 tabular-nums whitespace-nowrap">
                    {activeRunSummary.qtyB.toLocaleString("en-IN")} units
                    <span className="text-gray-400 font-normal ml-1">
                      ({activeRunSummary.totalQty > 0 ? ((activeRunSummary.qtyB / activeRunSummary.totalQty) * 100).toFixed(1) : "0.0"}%)
                    </span>
                  </span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-amber-500 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, activeRunSummary.totalQty > 0 ? (activeRunSummary.qtyB / activeRunSummary.totalQty) * 100 : 0))}%` }}
                  ></div>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-[11px] text-gray-400 mt-1 tabular-nums">
                  <span>{activeRunSummary.countB} parts</span>
                  <span>Value: ₹{activeRunSummary.valB.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>

              {/* Category C */}
              <div>
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500 shrink-0"></span>
                    <span className="font-bold text-gray-800">Category C (Low Order Qty)</span>
                  </div>
                  <span className="font-mono font-bold text-gray-900 tabular-nums whitespace-nowrap">
                    {activeRunSummary.qtyC.toLocaleString("en-IN")} units
                    <span className="text-gray-400 font-normal ml-1">
                      ({activeRunSummary.totalQty > 0 ? ((activeRunSummary.qtyC / activeRunSummary.totalQty) * 100).toFixed(1) : "0.0"}%)
                    </span>
                  </span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-green-500 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, activeRunSummary.totalQty > 0 ? (activeRunSummary.qtyC / activeRunSummary.totalQty) * 100 : 0))}%` }}
                  ></div>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-[11px] text-gray-400 mt-1 tabular-nums">
                  <span>{activeRunSummary.countC} parts</span>
                  <span>Value: ₹{activeRunSummary.valC.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 mt-4 border-t border-gray-100 text-xs text-gray-500 flex flex-wrap justify-between gap-2">
              <span>Total Replenishment Items: {activeRunSummary.totalParts}</span>
              <span className="font-semibold text-gray-700">Pareto (Order Qty): 70% / 20% / 10%</span>
            </div>
          </div>
        )}
      </div>

      {/* TOP 5 HIGH-QUANTITY PARTS */}
      {topParts.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 sm:p-6 mb-6 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-gray-900 truncate">Top High-Quantity Parts to Replenish</h2>
              <p className="text-xs text-gray-400">Highest order quantity items in selected run ({activeRun?.jobId.slice(0, 8).toUpperCase()})</p>
            </div>
            <Link
              href="/dashboard/history"
              className="text-xs font-semibold text-[#1c5ba9] hover:underline flex items-center gap-1 shrink-0 whitespace-nowrap"
            >
              View Full Item List <ArrowRight size={14} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[600px]">
              <thead className="bg-gray-50 text-gray-600 uppercase text-[10px] font-semibold border-y border-gray-200">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">Part Number</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Order Qty</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Price (₹)</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Value (₹)</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 tabular-nums">
                {topParts.map((item, idx) => {
                  const cat = (item.category || "C").toUpperCase();
                  const badgeClass =
                    cat === "A"
                      ? "bg-red-100 text-red-700"
                      : cat === "B"
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-green-100 text-green-700";

                  return (
                    <tr key={`${item.partNumber}-${idx}`} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-4 py-3 font-semibold text-gray-900 whitespace-nowrap">{item.partNumber}</td>
                      <td className="px-4 py-3 text-gray-600 max-w-[240px] truncate" title={item.description || "-"}>
                        {item.description || "-"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-blue-600 whitespace-nowrap">
                        {(item.orderQty || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">
                        {item.price != null ? item.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-gray-900 whitespace-nowrap">
                        ₹{item.value != null ? item.value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeClass}`}>
                          {cat}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FORECAST RUN COMPARISON TABLE */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 sm:p-6 min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-gray-900 truncate">Forecast Run Comparisons</h2>
            <p className="text-xs text-gray-400">All recent {runSummaries.length} forecast execution results</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[680px]">
            <thead className="bg-gray-50 text-gray-600 uppercase text-[10px] font-semibold border-y border-gray-200">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Job ID</th>
                <th className="px-4 py-3 whitespace-nowrap">Run Date</th>
                {isAdmin && <th className="px-4 py-3 whitespace-nowrap">User</th>}
                <th className="px-4 py-3 text-right whitespace-nowrap">Parts</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Total Units</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Order Value (₹)</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Priority (Cat A)</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 tabular-nums">
              {tableSummaries
                .slice((runPage - 1) * runPageSize, runPage * runPageSize)
                .map((summary) => {
                  const isSelected = activeRun?.jobId === summary.jobId;
                  return (
                    <tr
                      key={summary.jobId}
                      className={`transition-colors cursor-pointer ${isSelected ? "bg-blue-50/60 font-semibold" : "hover:bg-gray-50"}`}
                      onClick={() => setSelectedJobId(summary.jobId)}
                    >
                      <td className="px-4 py-3 font-mono text-[#1c5ba9] whitespace-nowrap">
                        {summary.jobId.slice(0, 8).toUpperCase()}
                      </td>
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                        {new Date(summary.createdDate).toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-gray-700 max-w-[140px] truncate" title={summary.username || "Self"}>
                          {summary.username || "Self"}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">
                        {summary.totalParts.toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">
                        {summary.totalQty.toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-gray-900 whitespace-nowrap">
                        ₹{summary.totalValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700">
                          {summary.countA}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedJobId(summary.jobId);
                          }}
                          className="text-xs text-[#1c5ba9] hover:underline font-bold cursor-pointer"
                        >
                          {isSelected ? "Selected" : "Select"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={runPage}
          totalItems={tableSummaries.length}
          pageSize={runPageSize}
          onPageChange={setRunPage}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageSizeChange={(sz) => {
            setRunPageSize(sz);
            setRunPage(1);
          }}
        />
      </div>
    </main>
  );
}
