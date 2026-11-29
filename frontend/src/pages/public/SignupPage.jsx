import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { clsx } from "clsx";
import { api } from "../../lib/api";
import { Logo } from "../../components/Logo";
import { Button, Card, Field, Input } from "../../components/ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d ()-]{7,20}$/;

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

export default function SignupPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const initialRole =
    location.state?.role === "investor" ? "investor" : "founder";

  const [role, setRole] = useState(initialRole);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errs = {};
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (!["founder", "investor"].includes(role)) {
      errs.role = "Select a role";
    }
    if (!cleanName) {
      errs.name = "Full name is required";
    } else if (cleanName.length > 100) {
      errs.name = "Name must be at most 100 characters";
    }
    if (!cleanEmail) {
      errs.email = "Email is required";
    } else if (cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
      errs.email = "Enter a valid email address";
    }
    if (cleanPhone && !PHONE_RE.test(cleanPhone)) {
      errs.phone = "Enter a valid phone number (7–20 digits)";
    }
    if (!password) {
      errs.password = "Password is required";
    } else if (password.length < 8) {
      errs.password = "Password must be at least 8 characters";
    } else if (
      password.length > 72 ||
      new TextEncoder().encode(password).length > 72
    ) {
      errs.password = "Password must be at most 72 bytes";
    } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errs.password = "Password must include at least one letter and one number";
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

    const cleanPhone = phone.trim();
    const payload = {
      role,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
    };

    const res = await api.post("/auth/signup", payload);
    setSubmitting(false);

    if (res.error) {
      if (res.error.code === "CONFLICT") {
        setFieldErrors({ email: "An account with this email already exists" });
        return;
      }
      const mapped = mapFieldErrors(res.error);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      } else {
        setFormError(res.error.message || "Unable to create account");
      }
      return;
    }

    navigate("/verify-email", {
      replace: true,
      state: { email: payload.email },
    });
  }

  return (
    <main className="auth-form mx-auto max-w-md px-4 py-10 sm:py-16">
      <Card className="p-6 sm:p-8">
        <div className="mb-5">
          <Logo size={28} />
        </div>
        <h1 className="text-xl font-semibold text-text">Create your FLEDGE account</h1>
        <p className="mt-1 text-sm text-text-muted">
          Choose your role and verify your email with a 6-digit code.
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
          <div className="flex flex-col gap-1.5">
            <span id="signup-role-label" className="text-sm font-medium text-text">
              Account type <span className="text-risk-text" aria-hidden="true">*</span>
            </span>
            <div
              role="radiogroup"
              aria-labelledby="signup-role-label"
              className="grid grid-cols-2 gap-2"
            >
              {[
                { value: "founder", label: "Founder" },
                { value: "investor", label: "Investor" },
              ].map((opt) => {
                const selected = role === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setRole(opt.value)}
                    className={clsx(
                      "min-h-[44px] rounded-md border px-3 py-2 text-sm font-medium transition-colors",
                      selected
                        ? "border-primary bg-primary-tint text-primary"
                        : "border-border bg-surface text-text hover:bg-surface-muted"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {fieldErrors.role && (
              <p role="alert" className="text-xs text-risk-text">
                {fieldErrors.role}
              </p>
            )}
          </div>

          <Field label="Full name" error={fieldErrors.name} required>
            <Input
              type="text"
              name="name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Mehta"
            />
          </Field>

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
            label="Phone (optional)"
            hint="Used for accepted investor-founder connections"
            error={fieldErrors.phone}
          >
            <Input
              type="tel"
              name="phone"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
          </Field>

          <div className="flex flex-col gap-1">
            <label htmlFor="signup-password" className="text-sm font-medium text-text">
              Password <span className="text-risk-text" aria-hidden="true">*</span>
            </label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
                aria-describedby="signup-password-hint"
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
              id="signup-password-hint"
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
            Create account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-text-muted">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </main>
  );
}
