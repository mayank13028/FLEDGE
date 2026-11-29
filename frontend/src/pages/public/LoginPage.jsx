import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth, roleHome } from "../../context/AuthContext";
import { Logo } from "../../components/Logo";
import { Button, Card, Field, Input } from "../../components/ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapFieldErrors(error) {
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

export default function LoginPage() {
  const { login, sessionExpired, clearSessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const expiredNotice = Boolean(location.state?.sessionExpired || sessionExpired);

  useEffect(() => {
    return () => {
      clearSessionExpired();
    };
  }, [clearSessionExpired]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errs = {};
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      errs.email = "Email is required";
    } else if (cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
      errs.email = "Enter a valid email address";
    }
    if (!password) {
      errs.password = "Password is required";
    } else if (password.length > 200) {
      errs.password = "Password must be at most 200 characters";
    }
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      email: email.trim().toLowerCase(),
      password,
    };
    const res = await login(payload);
    setSubmitting(false);

    if (res.error) {
      const mapped = mapFieldErrors(res.error);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      } else {
        setFormError(res.error.message || "Unable to sign in");
      }
      return;
    }

    if (res.user?.role) {
      navigate(roleHome(res.user.role), { replace: true });
    } else {
      navigate("/", { replace: true });
    }
  }

  return (
    <main className="auth-form mx-auto max-w-md px-4 py-10 sm:py-16">
      <Card className="p-6 sm:p-8">
        <div className="mb-5">
          <Logo size={28} />
        </div>
        <h1 className="text-xl font-semibold text-text">Sign in to FLEDGE</h1>
        <p className="mt-1 text-sm text-text-muted">
          Enter your account email and password.
        </p>

        {expiredNotice && (
          <div
            role="status"
            className="mt-4 rounded-md border border-border bg-primary-tint px-3.5 py-2.5 text-sm text-text"
          >
            Your session expired. Please sign in again.
          </div>
        )}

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

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-sm font-medium text-text">
                Password <span className="text-risk-text" aria-hidden="true">*</span>
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-primary hover:underline py-1"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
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
            {fieldErrors.password && (
              <p role="alert" className="text-xs text-risk-text">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <Button type="submit" loading={submitting} className="mt-2 w-full">
            Sign in
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-text-muted">
          New to FLEDGE?{" "}
          <Link to="/signup" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </main>
  );
}
