export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const OTP_RE = /^\d{6}$/;

export function validateEmail(email) {
  const clean = email.trim().toLowerCase();
  if (!clean) return "Email is required";
  if (clean.length > 254 || !EMAIL_RE.test(clean)) {
    return "Enter a valid email address";
  }
  return "";
}

export function validateOtp(otp) {
  const clean = otp.trim();
  if (!clean) return "6-digit code is required";
  if (!OTP_RE.test(clean)) return "Enter the 6-digit numeric code";
  return "";
}

export function validateNewPassword(password) {
  if (!password) return "Password is required";
  if (password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 72 || new TextEncoder().encode(password).length > 72) {
    return "Password must be at most 72 bytes";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must include at least one letter and one number";
  }
  return "";
}

export function mapFieldErrors(error) {
  const fields = {};
  if (error?.code === "VALIDATION_ERROR" && Array.isArray(error.details)) {
    for (const issue of error.details) {
      const key = issue?.path?.[0];
      if (key && !fields[key]) {
        fields[key] = issue.message || "Invalid value";
      }
    }
  }
  return fields;
}
