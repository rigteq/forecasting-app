"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";

const ADMIN_ONLY_PATHS = [
  "/dashboard",
  "/dashboard/clients",
  "/dashboard/part-price-list",
];

type SessionStatus = "checking" | "authorized" | "unauthenticated" | "forbidden";

function isJwtExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    if (typeof payload.exp === "number") {
      return Date.now() >= payload.exp * 1000;
    }
    return false;
  } catch {
    return true;
  }
}

function isAdminRole(role: string | null): boolean {
  return role === "ROLE_ADMIN" || role === "ADMIN";
}

function isAdminOnlyRoute(pathname: string): boolean {
  if (pathname === "/dashboard") return true;
  return ADMIN_ONLY_PATHS.some(
    (p) => p !== "/dashboard" && (pathname === p || pathname.startsWith(`${p}/`))
  );
}

function getClientSessionToken(): string {
  if (typeof window === "undefined") return "__SSR__";
  const token = localStorage.getItem("accessToken") || "";
  const role = localStorage.getItem("role") || "";
  if (!token.trim() || isJwtExpired(token)) {
    return "INVALID";
  }
  return `${token}|${role}`;
}

function getServerSessionToken(): string {
  return "__SSR__";
}

function forceRedirectToLogin() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("role");
  if (window.location.pathname !== "/") {
    window.location.replace("/");
  }
}

function subscribeSessionEvents(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleCheckAndNotify = () => {
    if (getClientSessionToken() === "INVALID") {
      forceRedirectToLogin();
    }
    callback();
  };

  const handleVisibility = () => {
    if (document.visibilityState === "visible") {
      handleCheckAndNotify();
    }
  };

  window.addEventListener("pageshow", handleCheckAndNotify);
  window.addEventListener("focus", handleCheckAndNotify);
  window.addEventListener("popstate", handleCheckAndNotify);
  window.addEventListener("storage", handleCheckAndNotify);
  window.addEventListener("auth-state-changed", handleCheckAndNotify);
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
    window.removeEventListener("pageshow", handleCheckAndNotify);
    window.removeEventListener("focus", handleCheckAndNotify);
    window.removeEventListener("popstate", handleCheckAndNotify);
    window.removeEventListener("storage", handleCheckAndNotify);
    window.removeEventListener("auth-state-changed", handleCheckAndNotify);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const sessionSnapshot = useSyncExternalStore(
    subscribeSessionEvents,
    getClientSessionToken,
    getServerSessionToken
  );

  let status: SessionStatus = "checking";
  if (sessionSnapshot === "__SSR__") {
    status = "checking";
  } else if (sessionSnapshot === "INVALID") {
    status = "unauthenticated";
  } else {
    const [, role] = sessionSnapshot.split("|");
    status = isAdminOnlyRoute(pathname) && !isAdminRole(role || null)
      ? "forbidden"
      : "authorized";
  }

  useEffect(() => {
    if (status === "unauthenticated") {
      forceRedirectToLogin();
      const retryTimer = window.setTimeout(() => {
        if (getClientSessionToken() === "INVALID") {
          forceRedirectToLogin();
        }
      }, 150);
      return () => window.clearTimeout(retryTimer);
    }

    if (status === "forbidden") {
      window.location.replace("/user-dashboard");
    }
  });

  if (status !== "authorized") {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#f5f8fa] text-[#1c5ba9] gap-2">
        <Loader2 size={26} className="animate-spin" />
        <span className="text-sm font-semibold">
          {status === "unauthenticated" ? "Redirecting to login..." : "Checking session..."}
        </span>
      </div>
    );
  }

  return <>{children}</>;
}
