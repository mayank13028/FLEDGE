import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { clsx } from "clsx";
import { api } from "../../lib/api";
import {
  mapFieldErrors,
  validateEmail,
  validateNewPassword,
  validateOtp,
} from "../../lib/authForm";
import { Logo } from "../../components/Logo";
import { Button, Card, Field, Input, useToast } from "../../components/ui";

export default function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const [email, setEmail] = useState(location.state?.email ?? "");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const errs = {};
    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;
    const otpErr = validateOtp(otp);
    if (otpErr) errs.otp = otpErr;
    const pwErr = validateNewPassword(password);
    if (pwErr) errs.password = pwErr;

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    const res = await api.post("/auth/reset-password", {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
      password,
    });
    setSubmitting(false);

    if (res.error) {
      if (res.error.code === "INVALID_OTP") {
        setFieldErrors({ otp: res.error.message || "Invalid or expired code" });
        return;
      }
      const mapped = mapFieldErrors(res.error);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      } else {
        setFormError(res.error.message || "Unable to reset password");
      }
      return;
    }

    toast("Password updated. Sign in with your new password.", "success");
    navigate("/login", { replace: true });
  }

  return (
    <main className="auth-form mx-auto max-w-md px-4 py-10 sm:py-16">
      <Card className="p-6 sm:p-8">
        <div className="mb-5">
          <Logo size={28} />
        </div>
        <h1 className="text-xl font-semibold text-text">Set a new password</h1>
        <p className="mt-1 text-sm text-text-muted">
          Enter the 6-digit code sent to your email and choose a new password.
        </p>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-risk-text/40 bg-risk-tint px-3.5 py-2.5 text-sm text-risk-text"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
          <Field label="Email" error={fieldErrors.email} required>
            <Input
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
            />
          </Field>

          <Field
            label="6-digit reset code"
            hint="Expires in 10 minutes"
            error={fieldErrors.otp}
            required
          >
            <Input
              type="text"
              name="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              className="tabular-nums tracking-widest"
            />
          </Field>

          <div className="flex flex-col gap-1">
            <label htmlFor="reset-password" className="text-sm font-medium text-text">
              New password <span className="text-risk-text" aria-hidden="true">*</span>
            </label>
            <div className="relative">
              <Input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
                aria-describedby="reset-password-hint"
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center text-text-muted hover:text-text rounded-r-md"
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            <p
              id="reset-password-hint"
              role={fieldErrors.password ? "alert" : undefined}
              className={clsx(
                "text-xs",
                fieldErrors.password ? "text-risk-text" : "text-text-muted"
              )}
            >
              {fieldErrors.password ??
                "8–72 characters, including at least one letter and one number."}
            </p>
          </div>

          <Button type="submit" loading={submitting} className="mt-2 w-full">
            Reset password
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-text-muted">
          Need a new code?{" "}
          <Link to="/forgot-password" className="font-medium text-primary hover:underline">
            Request reset code
          </Link>
        </p>
      </Card>
    </main>
  );
}
