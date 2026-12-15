export const DEFAULT_SAFE_ERROR =
  "Something went wrong on our end. Please try again shortly or contact support@vardhanforecasting.com.";

const SAFE_EXACT_MESSAGES = new Set<string>([
  "Invalid username or password",
  "Invalid username or 4-digit PIN",
  "Please enter your username.",
  "Please enter your username",
  "Please enter your password.",
  "Please enter your password",
  "Please enter your 4-digit numeric PIN.",
  "Please enter a valid 4-digit PIN",
  "PIN is not set for this account. Please sign in with your password and add a PIN in Profile Settings.",
  "4-digit PIN is not set up for this account. Please sign in with your password and add a PIN in Profile Settings.",
  "Your account is disabled. Please contact admin.",
  "Your account does not have a valid email address for 2FA. Please contact support@vardhanforecasting.com.",
  "Verification session is invalid. Please sign in again.",
  "Verification session not found. Please sign in again.",
  "Please enter the 6-digit verification code from your email.",
  "Please enter the 6-digit verification code sent to your email.",
  "This verification code has already been used or invalidated. Please sign in again.",
  "This verification code has expired. Please click 'Resend Code' or sign in again.",
  "Too many incorrect attempts. Please sign in again to get a new code.",
  "Please enter your registered email address.",
  "Please enter a valid email address (for example, name@company.com).",
  "That doesn't look like a valid email address (example: name@company.com). Please check and try again.",
  "We couldn't find an account with that email address. Please check the spelling or contact support@vardhanforecasting.com.",
  "No valid email address is linked to this account. Please contact support@vardhanforecasting.com.",
  "This account is currently inactive. Please contact admin or email support@vardhanforecasting.com.",
  "Invalid reset request.",
  "Your new password must be at least 8 characters long.",
  "Please choose a password that is at least 8 characters long.",
  "Both passwords do not match. Please re-type them carefully.",
  "Account no longer exists. Please contact support@vardhanforecasting.com.",
  "Account not found",
  "This password reset link is invalid or incomplete. Please request a new one.",
  "Your password reset link is incomplete or missing. Please request a new reset link from the login page.",
  "This password reset link is invalid or has expired. Please request a new one.",
  "This password reset link has already been used. Please request a new link if you need to reset your password again.",
  "This password reset link has expired (links are valid for 30 minutes). Please request a new one.",
  "Unable to send email right now. Please try again later or contact support@vardhanforecasting.com.",
  "Email service is temporarily unavailable. Please try again later or contact support@vardhanforecasting.com.",
  "Please save a valid email address in your profile before enabling Two-Factor Authentication.",
  "No active verification request found. Please click 'Send Code' again.",
  "This verification code has expired. Please request a new code.",
  "Too many incorrect attempts. Please request a new verification code.",
  "No valid email address is registered for this account.",
  "You do not have permission to update another user's profile",
  "Username already exists",
  "Email already registered",
  "Please enter a valid email address",
  "PIN must be exactly 4 digits",
  "Login PIN must be exactly 4 digits",
  "New password must be at least 8 characters long",
  "User not found",
  "User not authenticated",
  "Please check the information you entered and try again.",
]);

const SAFE_PREFIXES = [
  "Incorrect verification code.",
];

const INTERNAL_LEAK_MARKERS = [
  "exception",
  "error creating bean",
  "unsatisfied dependency",
  "post-processing",
  "merged bean",
  "beandefinition",
  "org.springframework",
  "org.hibernate",
  "jakarta.",
  "java.lang.",
  "java.io.",
  "java.sql.",
  "com.forecasting",
  "nullpointer",
  "classcast",
  "sql [",
  "psqlexception",
  "jdbc",
  "hikari",
  "target\\classes",
  "target/classes",
  "src\\main",
  "src/main",
  "c:\\",
  "e:\\",
  "d:\\",
  "stacktrace",
  "caused by:",
];

export function getSafeUiErrorMessage(
  rawMessage: unknown,
  fallback: string = DEFAULT_SAFE_ERROR
): string {
  if (typeof rawMessage !== "string") {
    return fallback;
  }

  const trimmed = rawMessage.trim();
  if (!trimmed || trimmed.length > 220) {
    return fallback;
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes("\n") || lower.includes("\r") || lower.includes("[") || lower.includes("]")) {
    return fallback;
  }
  for (const marker of INTERNAL_LEAK_MARKERS) {
    if (lower.includes(marker)) {
      return fallback;
    }
  }

  if (SAFE_EXACT_MESSAGES.has(trimmed)) {
    return trimmed;
  }
  for (const prefix of SAFE_PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      return trimmed;
    }
  }

  return fallback;
}

export async function parseJsonSafely(res: Response): Promise<{
  status?: string;
  message?: string;
  error?: string;
  data?: Record<string, unknown>;
} | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}
