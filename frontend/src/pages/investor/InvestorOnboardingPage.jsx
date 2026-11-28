import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import { api } from "../../lib/api";
import {
  Button,
  Card,
  Field,
  Input,
  Skeleton,
  SkeletonText,
  useToast,
} from "../../components/ui";
import { StatusBadge } from "../../components/domain";

const ORG_TYPES = [
  { value: "vc", label: "Venture Capital (VC)" },
  { value: "angel", label: "Angel Investor / Network" },
  { value: "corporate", label: "Corporate Venture" },
  { value: "government", label: "Government / Institutional" },
  { value: "other", label: "Other" },
];

const STAGES = [
  { value: "idea", label: "Idea" },
  { value: "mvp", label: "MVP" },
  { value: "revenue", label: "Revenue" },
];

const PROOF_MIMES = ["application/pdf", "image/jpeg", "image/png"];
const PROOF_MAX_BYTES = 15 * 1048576;

export default function InvestorOnboardingPage() {
  const toast = useToast();
  const location = useLocation();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const verificationRequired = Boolean(location.state?.verificationRequired);

  const [hasProfile, setHasProfile] = useState(false);
  const [organisationName, setOrganisationName] = useState("");
  const [orgType, setOrgType] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [sectorInput, setSectorInput] = useState("");
  const [interestedSectors, setInterestedSectors] = useState([]);
  const [preferredStages, setPreferredStages] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [proofError, setProofError] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState("");

  const profileQuery = useQuery({
    queryKey: ["investor", "profile"],
    retry: (count, err) => (err?.code === "NOT_FOUND" ? false : count < 1),
    queryFn: async () => {
      const res = await api.get("/investor/profile");
      if (res.error) throw res.error;
      return res.data;
    },
  });

  useEffect(() => {
    if (profileQuery.data) {
      const p = profileQuery.data;
      setHasProfile(true);
      setOrganisationName(p.organisation_name ?? "");
      setOrgType(p.org_type ?? "");
      setContactPerson(p.contact_person ?? "");
      setInterestedSectors(
        Array.isArray(p.interested_sectors) ? p.interested_sectors : []
      );
      setPreferredStages(
        Array.isArray(p.preferred_stages) ? p.preferred_stages : []
      );
    } else if (profileQuery.error?.code === "NOT_FOUND") {
      setHasProfile(false);
    }
  }, [profileQuery.data, profileQuery.error]);

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      const res = hasProfile
        ? await api.put("/investor/profile", payload)
        : await api.post("/investor/profile", payload);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: (data) => {
      setHasProfile(true);
      setFieldErrors({});
      setFormError("");
      queryClient.setQueryData(["investor", "profile"], data);
      queryClient.invalidateQueries({ queryKey: ["investor", "verification-gate"] });
      queryClient.invalidateQueries({ queryKey: ["investor", "dashboard"] });
      toast("Investor profile saved.", "success");
    },
    onError: (err) => {
      if (err?.code === "VALIDATION_ERROR" && Array.isArray(err.details)) {
        const mapped = {};
        for (const issue of err.details) {
          const k = issue?.path?.[0];
          if (k && !mapped[k]) mapped[k] = issue.message || "Invalid value";
        }
        setFieldErrors(mapped);
      }
      setFormError(err?.message || "Could not save investor profile.");
      toast(err?.message || "Save failed.", "error");
    },
  });

  const proofMutation = useMutation({
    mutationFn: async (file) => {
      const fd = new FormData();
      fd.append("kind", "verification");
      fd.append("file", file);
      const up = await api.upload("/files/upload", fd);
      if (up.error) throw up.error;
      const ver = await api.post("/investor/verification", {
        proof_url: up.data.url,
      });
      if (ver.error) throw ver.error;
      return { profile: ver.data, fileName: file.name };
    },
    onSuccess: ({ profile: updated, fileName }) => {
      setProofError("");
      setUploadedFileName(fileName);
      setHasProfile(true);
      queryClient.setQueryData(["investor", "profile"], updated);
      queryClient.invalidateQueries({ queryKey: ["investor", "verification-gate"] });
      queryClient.invalidateQueries({ queryKey: ["investor", "dashboard"] });
      toast("Verification proof submitted for admin review.", "success");
    },
    onError: (err) => {
      setProofError(err?.message || "Verification upload failed.");
      toast(err?.message || "Verification upload failed.", "error");
    },
  });

  function addSector() {
    const clean = sectorInput.trim();
    if (!clean) return;
    if (clean.length > 80) {
      setFieldErrors((p) => ({
        ...p,
        interested_sectors: "Each sector must be 80 characters or fewer",
      }));
      return;
    }
    if (interestedSectors.length >= 50) {
      setFieldErrors((p) => ({
        ...p,
        interested_sectors: "Maximum 50 sectors allowed",
      }));
      return;
    }
    if (!interestedSectors.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setInterestedSectors((prev) => [...prev, clean]);
    }
    setSectorInput("");
  }

  function toggleStage(stage) {
    setPreferredStages((prev) =>
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage]
    );
  }

  function handleSave(e) {
    e.preventDefault();
    const errs = {};
    if (organisationName.trim().length > 160) {
      errs.organisation_name = "Must be at most 160 characters";
    }
    if (contactPerson.trim().length > 100) {
      errs.contact_person = "Must be at most 100 characters";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    const payload = {};
    if (organisationName.trim()) payload.organisation_name = organisationName.trim();
    if (orgType) payload.org_type = orgType;
    if (contactPerson.trim()) payload.contact_person = contactPerson.trim();
    if (interestedSectors.length > 0) payload.interested_sectors = interestedSectors;
    if (preferredStages.length > 0) payload.preferred_stages = preferredStages;

    saveMutation.mutate(payload);
  }

  function handleProofSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProofError("");
    if (file.size > PROOF_MAX_BYTES) {
      setProofError("Verification document must be 15 MB or smaller.");
      return;
    }
    if (file.type && !PROOF_MIMES.includes(file.type)) {
      setProofError("Upload a PDF, JPEG, or PNG document.");
      return;
    }
    proofMutation.mutate(file);
  }

  if (profileQuery.isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <SkeletonText lines={5} />
      </div>
    );
  }

  if (profileQuery.error && profileQuery.error.code !== "NOT_FOUND") {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {profileQuery.error.message || "Unable to load investor profile."}
          </p>
          <Button variant="secondary" onClick={() => profileQuery.refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const profile = profileQuery.data;
  const verStatus = profile?.verification_status ?? "pending";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border-soft pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-ink">
              Investor Onboarding &amp; Verification
            </h1>
            {hasProfile && <StatusBadge status={verStatus} />}
          </div>
          <p className="text-sm text-text-muted mt-1">
            Provide your organisation details and upload verification proof to
            unlock startup discovery.
          </p>
        </div>
      </div>

      {/* Redirected from discovery/detail banner */}
      {verificationRequired && verStatus !== "approved" && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary-tint/50 px-4 py-3 text-sm text-ink"
        >
          <ShieldAlert
            size={18}
            className="mt-0.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p>
            Organisation approval is required before browsing or viewing
            startups. Complete your profile and upload verification proof below.
          </p>
        </div>
      )}

      {/* Status banner */}
      {hasProfile && verStatus === "approved" && (
        <Card className="p-4 border-success-text/40 bg-success-tint/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-success-text">
            <CheckCircle2 size={20} className="shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Organisation Approved</p>
              <p className="text-xs text-text">
                Note: changing your organisation name or type will reset
                verification to pending.
              </p>
            </div>
          </div>
          <Link
            to="/startups"
            className="inline-flex items-center justify-center min-h-[44px] rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark shrink-0"
          >
            Browse Startups
          </Link>
        </Card>
      )}

      {hasProfile && verStatus === "pending" && (
        <Card className="p-4 border-border bg-surface-muted flex items-start gap-3">
          <Clock size={18} className="mt-0.5 shrink-0 text-ink" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-ink">
              Verification Pending Review
            </p>
            <p className="text-xs text-text-muted mt-0.5">
              {profile?.proof_url
                ? "Your verification proof is queued for administrator review."
                : "Upload your organisation verification document below to complete review."}
            </p>
          </div>
        </Card>
      )}

      {hasProfile && verStatus === "rejected" && (
        <Card className="p-4 border-risk-text/40 bg-risk-tint flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3 text-risk-text">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Verification Rejected</p>
              <p className="text-xs mt-0.5">
                Check your notifications for the administrator&apos;s feedback,
                then upload an updated verification document.
              </p>
            </div>
          </div>
          <Link
            to="/notifications"
            className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-risk-text/40 bg-surface px-4 py-2 text-xs font-medium text-risk-text hover:bg-surface-muted shrink-0"
          >
            View Notifications
          </Link>
        </Card>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-risk-text/40 bg-risk-tint px-4 py-3 text-sm text-risk-text"
        >
          {formError}
        </div>
      )}

      {/* Profile Form */}
      <form onSubmit={handleSave} className="flex flex-col gap-6" noValidate>
        <Card className="p-6 flex flex-col gap-4">
          <h2 className="text-base font-semibold text-ink">
            Organisation Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Organisation Name"
              error={fieldErrors.organisation_name}
            >
              <Input
                maxLength={160}
                value={organisationName}
                onChange={(e) => setOrganisationName(e.target.value)}
                placeholder="e.g. Orchid Ventures"
              />
            </Field>

            <Field label="Organisation Type" error={fieldErrors.org_type}>
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <option value="">Select type</option>
                {ORG_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Contact Person"
              error={fieldErrors.contact_person}
              className="sm:col-span-2"
            >
              <Input
                maxLength={100}
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Primary representative name"
              />
            </Field>
          </div>

          {/* Interested sectors */}
          <div className="flex flex-col gap-2 pt-2">
            <label
              htmlFor="sector-input"
              className="text-sm font-medium text-ink"
            >
              Interested Sectors
            </label>
            <div className="flex gap-2">
              <Input
                id="sector-input"
                maxLength={80}
                value={sectorInput}
                onChange={(e) => setSectorInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSector();
                  }
                }}
                placeholder="e.g. fintech, agritech"
              />
              <Button type="button" variant="secondary" onClick={addSector}>
                <Plus size={16} aria-hidden="true" />
                Add
              </Button>
            </div>
            {fieldErrors.interested_sectors && (
              <p className="text-xs text-risk-text">
                {fieldErrors.interested_sectors}
              </p>
            )}
            {interestedSectors.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {interestedSectors.map((sec) => (
                  <span
                    key={sec}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-ink"
                  >
                    {sec}
                    <button
                      type="button"
                      aria-label={`Remove ${sec}`}
                      onClick={() =>
                        setInterestedSectors((prev) =>
                          prev.filter((s) => s !== sec)
                        )
                      }
                      className="text-text-muted hover:text-ink"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Preferred stages */}
          <div className="flex flex-col gap-2 pt-2">
            <span className="text-sm font-medium text-ink">
              Preferred Stages
            </span>
            <div className="flex flex-wrap gap-3">
              {STAGES.map((st) => {
                const checked = preferredStages.includes(st.value);
                return (
                  <label
                    key={st.value}
                    className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2 text-sm text-ink cursor-pointer min-h-[44px] hover:bg-surface-muted"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStage(st.value)}
                      className="h-4 w-4 accent-primary"
                    />
                    {st.label}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={saveMutation.isPending}>
              Save Profile
            </Button>
          </div>
        </Card>
      </form>

      {/* Verification Proof Upload */}
      <Card className="p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Verification Proof
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Upload SEBI/registration certificate, fund letter, or ID proof
              (PDF, JPEG, or PNG · Max 15 MB).
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              disabled={proofMutation.isPending}
              onChange={handleProofSelect}
              className="sr-only"
            />
            <Button
              type="button"
              variant="secondary"
              loading={proofMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} aria-hidden="true" />
              {profile?.proof_url ? "Replace Proof" : "Upload Proof"}
            </Button>
          </div>
        </div>

        {profile?.proof_url && (
          <div className="flex items-center gap-2 rounded-md border border-border-soft bg-surface-muted px-3 py-2 text-xs text-ink">
            <FileText size={14} className="text-primary shrink-0" aria-hidden="true" />
            <span className="truncate font-medium">
              {uploadedFileName
                ? `${uploadedFileName} (${profile.proof_url})`
                : profile.proof_url}
            </span>
          </div>
        )}

        {proofError && (
          <p className="text-xs text-risk-text" role="alert">
            {proofError}
          </p>
        )}
      </Card>
    </div>
  );
}
