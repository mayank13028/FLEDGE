import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { mapFieldErrors, validateEmail } from "../../lib/authForm";
import { Logo } from "../../components/Logo";
import { Button, Card, Field, Input, useToast } from "../../components/ui";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldErrors({ email: emailErr });
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    const cleanEmail = email.trim().toLowerCase();
    const res = await api.post("/auth/forgot-password", { email: cleanEmail });
    setSubmitting(false);

    if (res.error) {
      const mapped = mapFieldErrors(res.error);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      } else {
        setFormError(res.error.message || "Unable to process request");
      }
      return;
    }

    toast("If an account exists, a reset code has been sent.", "success");
    navigate("/reset-password", { state: { email: cleanEmail } });
  }

  return (
    <main className="auth-form mx-auto max-w-md px-4 py-10 sm:py-16">
      <Card className="p-6 sm:p-8">
        <div className="mb-5">
          <Logo size={28} />
        </div>
        <h1 className="text-xl font-semibold text-text">Reset your password</h1>
        <p className="mt-1 text-sm text-text-muted">
          Enter your email address and we will send a 6-digit reset code.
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

          <Button type="submit" loading={submitting} className="mt-2 w-full">
            Send reset code
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-text-muted">
          Remembered your password?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </main>
  );
}
