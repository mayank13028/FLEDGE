import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { mapFieldErrors, validateEmail, validateOtp } from "../../lib/authForm";
import { Logo } from "../../components/Logo";
import { Button, Card, Field, Input, useToast } from "../../components/ui";

export default function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const initialEmail = location.state?.email ?? "";
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialEmail ? 60 : 0);
  const [demoCode, setDemoCode] = useState(null);

  useEffect(() => {
    let active = true;
    void api.get("/auth/config").then(({ data }) => {
      if (active && data?.demo_otp_enabled && /^[0-9]{6}$/.test(data.demo_otp_code)) {
        setDemoCode(data.demo_otp_code);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => {
      setCooldown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const errs = {};
    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;
    const otpErr = validateOtp(otp);
    if (otpErr) errs.otp = otpErr;

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    const res = await api.post("/auth/verify", {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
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
        setFormError(res.error.message || "Verification failed");
      }
      return;
    }

    toast("Email verified. You can now sign in.", "success");
    navigate("/login", { replace: true });
  }

  async function handleResend() {
    setFormError("");
    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldErrors({ email: emailErr });
      return;
    }
    setFieldErrors({});
    setResending(true);

    const res = await api.post("/auth/resend-otp", {
      email: email.trim().toLowerCase(),
    });
    setResending(false);

    if (res.error) {
      const mapped = mapFieldErrors(res.error);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      } else {
        setFormError(res.error.message || "Unable to resend code");
      }
      return;
    }

    setCooldown(60);
    toast(demoCode ? "Verification code renewed." : "Verification code sent.", "success");
  }

  return (
    <main className="auth-form mx-auto max-w-md px-4 py-10 sm:py-16">
      <Card className="p-6 sm:p-8">
        <div className="mb-5">
          <Logo size={28} />
        </div>
        <h1 className="text-xl font-semibold text-text">Verify your email</h1>
        <p className="mt-1 text-sm text-text-muted">
          {demoCode
            ? "Enter the 6-digit verification code shown below."
            : "Enter the 6-digit verification code sent to your email address."}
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
            label="6-digit code"
            hint={demoCode ? `Demo mode: use code ${demoCode}` : "Expires in 10 minutes"}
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
              className="tabular-nums tracking-widest"
            />
          </Field>

          <Button type="submit" loading={submitting} className="mt-2 w-full">
            Verify email
          </Button>
        </form>

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-border-soft pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={resending}
            disabled={cooldown > 0}
            onClick={handleResend}
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </Button>
          <Link
            to="/login"
            className="inline-flex items-center min-h-[44px] px-2 text-sm font-medium text-primary hover:underline"
          >
            Back to Sign in
          </Link>
        </div>
      </Card>
    </main>
  );
}
