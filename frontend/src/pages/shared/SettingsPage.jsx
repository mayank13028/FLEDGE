import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, Card, EmptyState, Field, Input, Skeleton, useToast } from "../../components/ui";

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const { toast } = useToast();

  // Profile state
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [profileErrors, setProfileErrors] = useState({});

  useEffect(() => {
    setName(user?.name ?? "");
    setPhone(user?.phone ?? "");
  }, [user]);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState({});

  // Reports pagination
  const [reportsPage, setReportsPage] = useState(1);

  const profileMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.patch("/auth/me", payload);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: async () => {
      await refreshUser();
      toast({ message: "Profile updated.", variant: "success" });
    },
    onError: (err) => {
      toast({ message: err?.message || "Failed to update profile.", variant: "error" });
    },
  });

  const passwordMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post("/auth/change-password", payload);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors({});
      toast({ message: "Password changed successfully.", variant: "success" });
    },
    onError: (err) => {
      if (err?.code === "INVALID_PASSWORD") {
        setPasswordErrors({ current_password: "Current password is incorrect." });
      } else {
        toast({ message: err?.message || "Failed to change password.", variant: "error" });
      }
    },
  });

  const reportsQuery = useQuery({
    queryKey: ["reports", "mine", reportsPage],
    queryFn: async () => {
      const res = await api.get(`/reports/mine?page=${reportsPage}&limit=10`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  function handleProfileSubmit(e) {
    e.preventDefault();
    const errs = {};
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    if (!cleanName) errs.name = "Name is required.";
    else if (cleanName.length > 120) errs.name = "Name must be at most 120 characters.";
    if (cleanPhone.length > 30) errs.phone = "Phone must be at most 30 characters.";

    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }
    setProfileErrors({});
    profileMutation.mutate({
      name: cleanName,
      phone: cleanPhone || null,
    });
  }

  function handlePasswordSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!currentPassword) errs.current_password = "Current password is required.";
    if (!newPassword) errs.new_password = "New password is required.";
    else if (newPassword.length < 8) errs.new_password = "Password must be at least 8 characters.";
    else if (newPassword.length > 200) errs.new_password = "Password must be at most 200 characters.";
    if (confirmPassword !== newPassword) errs.confirm_password = "Passwords do not match.";

    if (Object.keys(errs).length > 0) {
      setPasswordErrors(errs);
      return;
    }
    setPasswordErrors({});
    passwordMutation.mutate({
      current_password: currentPassword,
      new_password: newPassword,
    });
  }

  const reports = reportsQuery.data?.items ?? [];
  const reportsMeta = reportsQuery.data?.meta ?? null;

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-text">Account Settings</h1>
          <p className="text-sm text-text-muted mt-0.5">
            {user?.email} · <span className="capitalize">{user?.role}</span>
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={logout}>
          Log out
        </Button>
      </div>

      {/* Edit Name / Phone */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-text mb-4">Profile Details</h2>
        <form onSubmit={handleProfileSubmit} noValidate className="space-y-4 max-w-md">
          <Field label="Full name" error={profileErrors.name} required>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              autoComplete="name"
            />
          </Field>
          <Field label="Phone number" error={profileErrors.phone} hint="Optional">
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={30}
              autoComplete="tel"
              placeholder="+91 98765 43210"
            />
          </Field>
          <Button type="submit" variant="primary" loading={profileMutation.isPending}>
            Save changes
          </Button>
        </form>
      </Card>

      {/* Change Password */}
      <Card className="p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-semibold text-text">Change Password</h2>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline min-h-[36px] px-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {showPasswords ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
            {showPasswords ? "Hide" : "Show"}
          </button>
        </div>
        <form onSubmit={handlePasswordSubmit} noValidate className="space-y-4 max-w-md">
          <Field label="Current password" error={passwordErrors.current_password} required>
            <Input
              type={showPasswords ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </Field>
          <Field label="New password" error={passwordErrors.new_password} hint="Minimum 8 characters" required>
            <Input
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Confirm new password" error={passwordErrors.confirm_password} required>
            <Input
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Button type="submit" variant="primary" loading={passwordMutation.isPending}>
            Update password
          </Button>
        </form>
      </Card>

      {/* My Reports */}
      <section aria-labelledby="my-reports-heading">
        <h2 id="my-reports-heading" className="text-lg font-semibold text-text mb-3">
          My Reports
        </h2>
        {reportsQuery.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        ) : reportsQuery.error ? (
          <p className="text-sm text-risk-text">
            {reportsQuery.error?.message || "Failed to load reports."}
          </p>
        ) : reports.length === 0 ? (
          <EmptyState
            title="No reports submitted"
            message="Reports you file against startups or users will appear here."
          />
        ) : (
          <>
            <ul className="space-y-3">
              {reports.map((r) => (
                <li
                  key={r.id}
                  className="rounded-lg border border-border-soft bg-surface p-4 flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text whitespace-pre-wrap break-words">
                      {r.reason}
                    </p>
                    <div className="flex flex-wrap gap-3 text-xs text-text-muted mt-1.5">
                      {r.target_startup_id && <span>Startup #{r.target_startup_id}</span>}
                      {r.target_user_id && <span>User #{r.target_user_id}</span>}
                      <span>Submitted {formatDate(r.created_at)}</span>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium px-2.5 py-0.5 rounded capitalize shrink-0 ${
                      r.status === "open"
                        ? "bg-primary-tint text-primary"
                        : r.status === "actioned"
                        ? "bg-success-tint text-success-text"
                        : "bg-surface-muted text-text-muted"
                    }`}
                  >
                    {r.status}
                  </span>
                </li>
              ))}
            </ul>

            {reportsMeta && reportsMeta.totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReportsPage((p) => Math.max(1, p - 1))}
                  disabled={reportsPage === 1}
                >
                  Previous
                </Button>
                <span className="text-sm text-text-muted">
                  Page {reportsMeta.page} of {reportsMeta.totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReportsPage((p) => p + 1)}
                  disabled={reportsPage >= reportsMeta.totalPages}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
