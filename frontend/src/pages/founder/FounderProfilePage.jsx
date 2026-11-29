import { CompanyLogo } from "../../components/domain/CompanyLogo";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Info,
  Lock,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { clsx } from "clsx";
import { api } from "../../lib/api";
import { formatInrPaise } from "../../lib/format";
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  ProgressBar,
  Skeleton,
  SkeletonText,
  useToast,
} from "../../components/ui";
import { StatusBadge } from "../../components/domain";

const SECTIONS = [
  { id: "company", label: "Company" },
  { id: "product", label: "Product" },
  { id: "traction", label: "Traction" },
  { id: "team", label: "Team" },
  { id: "market", label: "Market" },
  { id: "funding", label: "Funding & Shareholding" },
  { id: "roadmap", label: "Roadmap" },
  { id: "files", label: "Files" },
];

const WEIGHTED_FIELDS = [
  { key: "company_name", label: "Company name", weight: 5, section: "company" },
  { key: "sector", label: "Sector", weight: 4, section: "company" },
  { key: "stage", label: "Stage", weight: 4, section: "company" },
  { key: "location", label: "Location", weight: 4, section: "company" },
  { key: "problem", label: "Problem", weight: 7, section: "product" },
  { key: "solution", label: "Solution", weight: 7, section: "product" },
  { key: "revenue", label: "Revenue", weight: 5, section: "traction" },
  { key: "users_count", label: "Users count", weight: 4, section: "traction" },
  { key: "team_size", label: "Team size", weight: 4, section: "team" },
  { key: "target_market", label: "Target market", weight: 5, section: "market" },
  { key: "business_model", label: "Business model", weight: 5, section: "market" },
  { key: "competitors", label: "Competitors", weight: 4, section: "market" },
  { key: "ask_amount", label: "Ask amount", weight: 6, section: "funding" },
  { key: "equity_offered", label: "Equity offered", weight: 4, section: "funding" },
  { key: "use_of_funds", label: "Use of funds", weight: 5, section: "funding" },
  { key: "shareholding", label: "Shareholding", weight: 5, section: "shareholding" },
  { key: "roadmap_1y", label: "1-year roadmap", weight: 6, section: "roadmap" },
  { key: "roadmap_3y", label: "3-year roadmap", weight: 6, section: "roadmap" },
  { key: "growth_plan", label: "Growth plan", weight: 6, section: "roadmap" },
  { key: "video_url", label: "Pitch video", weight: 4, section: "files", optional: true },
];

const UPLOAD_RULES = {
  logo: {
    label: "Company Logo",
    accept: ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp",
    mimes: ["image/png", "image/jpeg", "image/webp"],
    maxMb: 3,
    hint: "PNG, JPEG, or WebP · Max 3 MB",
    field: "logo_url",
  },
  deck: {
    label: "Pitch Deck",
    accept: ".pdf,application/pdf",
    mimes: ["application/pdf"],
    maxMb: 15,
    hint: "PDF only · Max 15 MB",
    field: "deck_url",
  },
  financials: {
    label: "Financials",
    accept:
      ".pdf,.xlsx,.csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv",
    mimes: [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/csv",
    ],
    maxMb: 15,
    hint: "PDF, XLSX, or CSV · Max 15 MB",
    field: "financials_url",
  },
  video: {
    label: "Pitch Video File",
    accept: ".mp4,.webm,video/mp4,video/webm",
    mimes: ["video/mp4", "video/webm"],
    maxMb: 200,
    hint: "MP4 or WebM, up to 200 MB",
    field: "video_url",
  },
};

const EMPTY_FORM = {
  company_name: "",
  tagline: "",
  logo_url: "",
  sector: "",
  stage: "",
  location: "",
  founded_on: "",
  website: "",
  problem: "",
  solution: "",
  target_market: "",
  business_model: "",
  revenue: "",
  users_count: "",
  team_size: "",
  ask_amount: "",
  equity_offered: "",
  use_of_funds: "",
  roadmap_1y: "",
  roadmap_3y: "",
  growth_plan: "",
  competitors: "",
  deck_url: "",
  financials_url: "",
  video_url: "",
  funding_history: [],
  shareholding: [],
};

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

const DEMO_PROFILE = {
  ...EMPTY_FORM,
  company_name: "Kaveri Demo Logistics",
  tagline: "Fictional cold-chain routing for tier-2 agri mandis",
  sector: "agritech",
  stage: "mvp",
  location: "Bengaluru, Karnataka",
  founded_on: "2024-04-15",
  website: "https://demo-kaveri.example.com",
  problem:
    "Smallholder produce loses value in transit due to fragmented cold-storage scheduling and unpredictable mandi wait times.",
  solution:
    "Modular solar-assisted cold hubs paired with shared route dispatch for regional farmer producer organisations.",
  target_market:
    "Farmer producer organisations and mandi aggregators across Karnataka and Maharashtra.",
  business_model:
    "Per-crate storage subscription combined with a flat per-trip route dispatch fee.",
  revenue: "240000000",
  users_count: "140",
  team_size: "8",
  ask_amount: "1500000000",
  equity_offered: "10",
  use_of_funds:
    "Deploy 6 modular cold hubs, fleet telemetry hardware, and 18 months of operations runway.",
  roadmap_1y:
    "Commission 6 hubs across 3 mandi corridors and onboard 500 active growers.",
  roadmap_3y:
    "Expand to 35 hubs across southern India with positive hub-level EBITDA.",
  growth_plan:
    "Partner with state agri-marketing boards and regional cooperative federations.",
  competitors:
    "Traditional diesel cold-storage operators and unorganized reefer fleets.",
  shareholding: [
    { holder_name: "Ananya Rao (Demo Founder)", percentage: "65" },
    { holder_name: "Vikram Nair (Demo Co-founder)", percentage: "25" },
    { holder_name: "ESOP Pool (Demo)", percentage: "10" },
  ],
};

function toFormState(data) {
  if (!data) return { ...EMPTY_FORM };
  return {
    company_name: data.company_name ?? "",
    tagline: data.tagline ?? "",
    logo_url: data.logo_url ?? "",
    sector: data.sector ?? "",
    stage: data.stage ?? "",
    location: data.location ?? "",
    founded_on: data.founded_on ? String(data.founded_on).slice(0, 10) : "",
    website: data.website ?? "",
    problem: data.problem ?? "",
    solution: data.solution ?? "",
    target_market: data.target_market ?? "",
    business_model: data.business_model ?? "",
    revenue: data.revenue != null ? String(data.revenue) : "",
    users_count: data.users_count != null ? String(data.users_count) : "",
    team_size: data.team_size != null ? String(data.team_size) : "",
    ask_amount: data.ask_amount != null ? String(data.ask_amount) : "",
    equity_offered:
      data.equity_offered != null ? String(data.equity_offered) : "",
    use_of_funds: data.use_of_funds ?? "",
    roadmap_1y: data.roadmap_1y ?? "",
    roadmap_3y: data.roadmap_3y ?? "",
    growth_plan: data.growth_plan ?? "",
    competitors: data.competitors ?? "",
    deck_url: data.deck_url ?? "",
    financials_url: data.financials_url ?? "",
    video_url: data.video_url ?? "",
    funding_history: Array.isArray(data.funding_history)
      ? data.funding_history.map((r) => ({
          round_name: r.round_name ?? "",
          amount: r.amount != null ? String(r.amount) : "",
          investors: r.investors ?? "",
          raised_on: r.raised_on ? String(r.raised_on).slice(0, 10) : "",
        }))
      : [],
    shareholding: Array.isArray(data.shareholding)
      ? data.shareholding.map((h) => ({
          holder_name: h.holder_name ?? "",
          percentage: h.percentage != null ? String(h.percentage) : "",
        }))
      : [],
  };
}

function TextArea({ error, className, ...props }) {
  return (
    <textarea
      className={clsx(
        "w-full rounded-md border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted",
        "transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        error
          ? "border-risk-text focus-visible:outline-risk-text"
          : "border-border hover:border-text-muted",
        className
      )}
      aria-invalid={error ? "true" : undefined}
      {...props}
    />
  );
}

function validateAndBuildPayload(form) {
  const errors = {};
  const payload = {};

  const addStr = (key, max) => {
    const val = (form[key] ?? "").trim();
    if (!val) return;
    if (max && val.length > max) {
      errors[key] = `Must be at most ${max} characters`;
      return;
    }
    payload[key] = val;
  };

  addStr("company_name", 160);
  addStr("tagline", 200);
  addStr("sector", 80);
  addStr("location", 120);
  addStr("problem");
  addStr("solution");
  addStr("target_market");
  addStr("business_model");
  addStr("use_of_funds");
  addStr("roadmap_1y");
  addStr("roadmap_3y");
  addStr("growth_plan");
  addStr("competitors");

  if (form.stage) payload.stage = form.stage;
  if (form.founded_on) payload.founded_on = form.founded_on;

  if (form.website.trim()) {
    try {
      const u = new URL(form.website.trim());
      if (u.protocol !== "https:") {
        errors.website = "Website must start with https://";
      } else {
        payload.website = u.href;
      }
    } catch {
      errors.website = "Enter a valid https:// URL";
    }
  }

  const addInt = (key, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
    const raw = String(form[key] ?? "").trim();
    if (raw === "") return;
    const num = Number(raw);
    if (!Number.isInteger(num) || num < min || num > max) {
      errors[key] =
        min > 0
          ? `Enter a whole number (${min} or more)`
          : "Enter a non-negative whole number";
      return;
    }
    payload[key] = num;
  };

  addInt("revenue", { min: 0 });
  addInt("users_count", { min: 0, max: 2147483647 });
  addInt("team_size", { min: 1, max: 2147483647 });
  addInt("ask_amount", { min: 1 });

  if (String(form.equity_offered ?? "").trim() !== "") {
    const eq = Number(form.equity_offered);
    if (Number.isNaN(eq) || eq < 0 || eq > 100) {
      errors.equity_offered = "Equity must be between 0 and 100";
    } else {
      payload.equity_offered = eq;
    }
  }

  // Files
  for (const key of ["logo_url", "deck_url", "financials_url"]) {
    const v = (form[key] ?? "").trim();
    if (v) payload[key] = v;
    else if (key === "logo_url") payload[key] = null;
  }

  if (form.video_url.trim()) {
    const v = form.video_url.trim();
    if (/^\/files\/[1-9]\d*$/.test(v)) {
      payload.video_url = v;
    } else {
      try {
        const u = new URL(v);
        if (u.protocol !== "https:") {
          errors.video_url = "External video URL must start with https://";
        } else {
          payload.video_url = u.href;
        }
      } catch {
        errors.video_url = "Upload a video or enter a valid https:// URL";
      }
    }
  }

  // Funding history
  if (form.funding_history.length > 0) {
    const rounds = [];
    for (let i = 0; i < form.funding_history.length; i++) {
      const r = form.funding_history[i];
      const name = (r.round_name ?? "").trim();
      const inv = (r.investors ?? "").trim();
      const amt = Number(r.amount);
      if (!name || name.length > 80) {
        errors.funding_history = `Row ${i + 1}: round name is required (max 80 chars)`;
        break;
      }
      if (!Number.isInteger(amt) || amt < 0) {
        errors.funding_history = `Row ${i + 1}: amount must be a non-negative integer (paise)`;
        break;
      }
      if (!inv || inv.length > 300) {
        errors.funding_history = `Row ${i + 1}: investors are required (max 300 chars)`;
        break;
      }
      const row = { round_name: name, amount: amt, investors: inv };
      if (r.raised_on) row.raised_on = r.raised_on;
      rounds.push(row);
    }
    if (!errors.funding_history) {
      payload.funding_history = rounds;
    }
  }

  // Shareholding
  if (form.shareholding.length > 0) {
    const holdings = [];
    let sum = 0;
    for (let i = 0; i < form.shareholding.length; i++) {
      const h = form.shareholding[i];
      const holder = (h.holder_name ?? "").trim();
      const pct = Number(h.percentage);
      if (!holder || holder.length > 120) {
        errors.shareholding = `Row ${i + 1}: holder name is required (max 120 chars)`;
        break;
      }
      if (Number.isNaN(pct) || pct <= 0 || pct > 100) {
        errors.shareholding = `Row ${i + 1}: percentage must be > 0 and <= 100`;
        break;
      }
      sum += pct;
      holdings.push({ holder_name: holder, percentage: pct });
    }
    if (!errors.shareholding && Math.abs(sum - 100) >= 0.01) {
      errors.shareholding = `Shareholding must sum to 100% (currently ${sum.toFixed(2)}%)`;
    }
    if (!errors.shareholding) {
      payload.shareholding = holdings;
    }
  }

  return { errors, payload };
}

function formatUploadError(err, rule) {
  if (!err) return "Upload isn't available right now. This is optional, you can continue.";
  if (err.code === "ABORTED") return "Upload cancelled.";
  if (err.code === "RATE_LIMIT") {
    return "Upload rate limit reached (8 per minute). Please wait a minute and try again.";
  }
  if (err.code === "FILE_TOO_LARGE" || err.code === "HTTP_413") {
    return `File is too large. Maximum size is ${rule.maxMb} MB.`;
  }
  if (err.code === "INVALID_FILE") {
    return `${err.message || "Unsupported file content."} (${rule.hint})`;
  }
  if (
    err.code === "NETWORK_ERROR" ||
    err.code === "STORAGE_UNAVAILABLE" ||
    err.code === "INTERNAL_ERROR" ||
    /^HTTP_5\d\d$/.test(err.code || "") ||
    /unexpected server error/i.test(err.message || "")
  ) {
    return "Upload isn't available right now. This is optional, you can continue.";
  }
  return err.message || "Upload isn't available right now. This is optional, you can continue.";
}

function SubmitDisabledReason({ canSubmit, isLocked, dirty, missingRequired, onJump }) {
  if (canSubmit) return null;

  if (isLocked) {
    return (
      <p className="text-xs text-text-muted">Under review</p>
    );
  }

  if (dirty) {
    return (
      <p className="text-xs text-text-muted">Save your changes first</p>
    );
  }

  if (missingRequired.length > 0) {
    return (
      <p className="text-xs text-text-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span>
          {missingRequired.length} required{" "}
          {missingRequired.length === 1 ? "field" : "fields"} missing:
        </span>
        {missingRequired.map((f, idx) => (
          <span key={f.key} className="inline-flex items-center">
            <button
              type="button"
              onClick={() => onJump(f.section)}
              className="font-medium text-primary hover:underline"
            >
              {f.label}
            </button>
            {idx < missingRequired.length - 1 && <span>,</span>}
          </span>
        ))}
      </p>
    );
  }

  return null;
}

function FileUploadControl({
  kind,
  value,
  disabled,
  onUploaded,
  onRemoved,
  toast,
  titleOverride,
  hintOverride,
}) {
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const rule = UPLOAD_RULES[kind];

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");

    const maxBytes = rule.maxMb * 1048576;
    if (file.size > maxBytes) {
      setError(`File is too large (${(file.size / 1048576).toFixed(1)} MB). Maximum is ${rule.maxMb} MB.`);
      return;
    }
    // Check MIME when browser provides one (CSV on Windows can be empty or application/vnd.ms-excel)
    const isCsv =
      kind === "financials" && file.name.toLowerCase().endsWith(".csv");
    if (file.type && !rule.mimes.includes(file.type) && !isCsv) {
      setError(`Unsupported file type (${file.type}). ${rule.hint}.`);
      return;
    }

    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", file);

    const controller = new AbortController();
    abortRef.current = controller;
    setUploading(true);
    const res = await api.upload("/files/upload", fd, { signal: controller.signal });
    abortRef.current = null;
    setUploading(false);

    if (res.error) {
      const msg = formatUploadError(res.error, rule);
      setError(msg);
      if (res.error.code !== "ABORTED") {
        toast(msg, "error");
      }
      return;
    }

    setFileName(file.name);
    onUploaded(res.data.url);
    toast(`${rule.label} uploaded. Save profile to persist.`, "success");
  }

  function handleCancelUpload() {
    abortRef.current?.abort();
  }

  async function handleRemove() {
    setError("");
    if (kind !== "logo" && value && /^\/files\/[1-9]\d*$/.test(value)) {
      const fileId = value.slice(7);
      setRemoving(true);
      const res = await api.delete(`/files/${fileId}`);
      setRemoving(false);
      if (res.error && res.error.code !== "NOT_FOUND") {
        setError(res.error.message || "Could not delete file.");
        toast(res.error.message || "Could not delete file.", "error");
        return;
      }
    }
    setFileName("");
    onRemoved();
  }

  const showFileBadge = Boolean(value && (kind !== "video" || /^\/files\/[1-9]\d*$/.test(value)));

  return (
    <div className="rounded-xl border border-border p-4 flex flex-col gap-3 bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-text">{titleOverride || rule.label}</p>
          <p className="text-xs text-text-muted">{hintOverride || rule.hint}</p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={rule.accept}
            disabled={disabled || uploading}
            onChange={handleFileSelect}
            className="sr-only"
          />
          {uploading ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCancelUpload}
            >
              Cancel
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled || removing}
              onClick={() => inputRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" />
              {showFileBadge ? "Replace" : "Upload"}
            </Button>
          )}
          {showFileBadge && !uploading && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              loading={removing}
              onClick={handleRemove}
            >
              <Trash2 size={14} aria-hidden="true" />
              Remove
            </Button>
          )}
        </div>
      </div>

      {uploading && (
        <p role="status" aria-live="polite" className="text-xs text-primary font-medium">
          Uploading {rule.label.toLowerCase()}… You can keep editing or cancel.
        </p>
      )}

      {showFileBadge && (
        <div className="flex items-center gap-2 rounded-md bg-surface-muted px-3 py-2 text-xs text-text border border-border-soft">
          <FileText size={14} className="text-primary shrink-0" aria-hidden="true" />
          <span className="truncate font-medium">
            {fileName ? `${fileName} (${value})` : value}
          </span>
        </div>
      )}

      {error && (
        <p className="text-xs text-risk-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function FounderProfilePage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(EMPTY_FORM);
  const [hasProfile, setHasProfile] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["founder", "profile"],
    retry: (count, err) => (err?.code === "NOT_FOUND" ? false : count < 1),
    queryFn: async () => {
      const res = await api.get("/founder/profile");
      if (res.error) throw res.error;
      return res.data;
    },
  });

  useEffect(() => {
    if (profileQuery.data) {
      setForm(toFormState(profileQuery.data));
      setHasProfile(true);
      setDirty(false);
    } else if (profileQuery.error?.code === "NOT_FOUND") {
      setHasProfile(false);
    }
  }, [profileQuery.data, profileQuery.error]);

  const profile = profileQuery.data;
  const status = profile?.status ?? "draft";
  const isLocked = status === "under_review";
  const serverCompletion = Math.round(profile?.completion_pct ?? 0);
  const hasPriorEval =
    Boolean(profile?.ai_evaluation) ||
    status === "live" ||
    status === "needs_improvement";

  const missingRequired = WEIGHTED_FIELDS.filter((f) => {
    if (f.optional) return false;
    if (f.key === "shareholding") {
      const arr = profile?.shareholding;
      return !Array.isArray(arr) || arr.length === 0;
    }
    const v = profile?.[f.key];
    return v == null || v === "";
  });
  const hasSavedVideo = Boolean(profile?.video_url);
  const canSubmit = !isLocked && !dirty && Boolean(profile) && missingRequired.length === 0;

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      const res = hasProfile
        ? await api.put("/founder/profile", payload)
        : await api.post("/founder/profile", payload);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: (data) => {
      setHasProfile(true);
      setDirty(false);
      setFieldErrors({});
      setFormError("");
      queryClient.setQueryData(["founder", "profile"], data);
      queryClient.invalidateQueries({ queryKey: ["founder", "dashboard"] });
      toast("Startup profile saved.", "success");
    },
    onError: (err) => {
      if (err?.code === "REVIEW_IN_PROGRESS") {
        setFormError(
          "Your profile is currently under AI review and cannot be edited (409 REVIEW_IN_PROGRESS)."
        );
        queryClient.invalidateQueries({ queryKey: ["founder", "profile"] });
      } else if (err?.code === "VALIDATION_ERROR" && Array.isArray(err.details)) {
        const mapped = {};
        for (const issue of err.details) {
          const k = issue?.path?.[0];
          if (k && !mapped[k]) mapped[k] = issue.message || "Invalid value";
        }
        setFieldErrors(mapped);
        setFormError("Please fix the highlighted validation errors.");
      } else {
        setFormError(err?.message || "Could not save profile.");
      }
      toast(err?.message || "Save failed.", "error");
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/founder/profile/submit", {});
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      setSubmitModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["founder", "profile"] });
      queryClient.invalidateQueries({ queryKey: ["founder", "dashboard"] });
      toast("Submitted for AI review.", "success");
      navigate("/founder/ai-evaluation");
    },
    onError: (err) => {
      setSubmitModalOpen(false);
      toast(err?.message || "Could not submit for AI review.", "error");
    },
  });

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function handleSave(e) {
    e.preventDefault();
    if (isLocked) return;
    const { errors, payload } = validateAndBuildPayload(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("Please fix the highlighted fields before saving.");
      return;
    }
    setFieldErrors({});
    setFormError("");
    saveMutation.mutate(payload);
  }

  function jumpToSection(sectionId) {
    const el = document.getElementById(`section-${sectionId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (profileQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <SkeletonText lines={6} />
      </div>
    );
  }

  if (profileQuery.error && profileQuery.error.code !== "NOT_FOUND") {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {profileQuery.error.message || "Unable to load profile."}
          </p>
          <Button variant="secondary" onClick={() => profileQuery.refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const shareholdingSum = form.shareholding.reduce(
    (acc, h) => acc + (Number(h.percentage) || 0),
    0
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-soft pb-5">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-text">
              Startup Profile Builder
            </h1>
            <StatusBadge status={status} />
          </div>
          <p className="text-sm text-text-muted">
            Complete all 19 required fields (96%) to submit for AI review; pitch video is optional (+4%).
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            {DEMO_MODE && !isLocked && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setForm({
                    ...DEMO_PROFILE,
                    shareholding: DEMO_PROFILE.shareholding.map((r) => ({ ...r })),
                  });
                  setFieldErrors({});
                  setFormError("");
                  setDirty(true);
                  toast("Demo data filled. Click Save Profile to save.", "default");
                }}
              >
                Fill demo data
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={isLocked}
              loading={saveMutation.isPending}
              onClick={handleSave}
            >
              Save Profile
            </Button>
            <Button
              type="button"
              variant="cta"
              disabled={!canSubmit}
              onClick={() => setSubmitModalOpen(true)}
            >
              Submit for AI Review
            </Button>
          </div>
          <SubmitDisabledReason
            canSubmit={canSubmit}
            isLocked={isLocked}
            dirty={dirty}
            missingRequired={missingRequired}
            onJump={jumpToSection}
          />
        </div>
      </div>

      {/* Review locked banner */}
      {isLocked && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary-tint/50 px-4 py-3 text-sm text-text"
        >
          <Lock size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Profile is currently <strong>under review</strong> and read-only
            (409 REVIEW_IN_PROGRESS). Editing will unlock once the evaluation
            finishes.
          </p>
        </div>
      )}

      {/* Draft reset warning */}
      {hasPriorEval && !isLocked && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm text-text"
        >
          <Info size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Saving changes after evaluation resets your profile status to{" "}
            <strong>draft</strong> and clears the current AI evaluation until you
            submit again.
          </p>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-risk-text/40 bg-risk-tint px-4 py-3 text-sm text-risk-text"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>{formError}</p>
        </div>
      )}

      {/* Server completion meter + missing required fields */}
      <Card className="p-5 flex flex-col gap-4">
        <ProgressBar
          value={serverCompletion}
          label="Server-verified profile completion"
          tone={missingRequired.length === 0 && hasProfile ? "success" : "primary"}
        />
        {dirty && (
          <p className="text-xs text-text-muted">
            You have unsaved changes. Save your profile to update completion and
            enable submission.
          </p>
        )}
        {missingRequired.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-text-muted">
              Missing required fields (click to jump):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {missingRequired.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => jumpToSection(f.section)}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-text hover:border-primary hover:text-primary transition-colors min-h-[32px]"
                >
                  {f.label} ({f.weight}%)
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-medium text-success-text">
            <CheckCircle2 size={15} aria-hidden="true" />
            All 19 required fields are saved. Ready to submit for AI review.
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-soft pt-3 text-xs text-text-muted">
          <span>
            Pitch video:{" "}
            <strong className="font-medium text-text">
              {hasSavedVideo ? "Added (+4% completion)" : "Optional, +4% completion"}
            </strong>
          </span>
          {!hasSavedVideo && (
            <button
              type="button"
              onClick={() => jumpToSection("files")}
              className="text-xs font-medium text-primary hover:underline"
            >
              Add pitch video
            </button>
          )}
        </div>
      </Card>

      {/* Section navigation */}
      <nav
        aria-label="Profile sections"
        className="flex flex-wrap gap-2 border-b border-border-soft pb-3"
      >
        {SECTIONS.map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => jumpToSection(sec.id)}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text hover:bg-surface-muted hover:border-primary min-h-[36px]"
          >
            {sec.label}
          </button>
        ))}
      </nav>

      {/* Form */}
      <form onSubmit={handleSave} className="flex flex-col gap-6" noValidate>
        {/* Company */}
        <Card id="section-company" className="p-6 flex flex-col gap-4 scroll-mt-6">
          <h2 className="text-base font-semibold text-text">Company</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Company Name" required error={fieldErrors.company_name}>
              <Input
                maxLength={160}
                disabled={isLocked}
                value={form.company_name}
                onChange={(e) => updateField("company_name", e.target.value)}
                placeholder="e.g. AgriSense Labs"
              />
            </Field>
            <Field label="Tagline" hint="Max 200 characters" error={fieldErrors.tagline}>
              <Input
                maxLength={200}
                disabled={isLocked}
                value={form.tagline}
                onChange={(e) => updateField("tagline", e.target.value)}
                placeholder="One-line summary"
              />
            </Field>
            <Field label="Sector" required error={fieldErrors.sector}>
              <Input
                maxLength={80}
                disabled={isLocked}
                value={form.sector}
                onChange={(e) => updateField("sector", e.target.value)}
                placeholder="e.g. agritech, fintech, SaaS"
              />
            </Field>
            <Field label="Stage" required error={fieldErrors.stage}>
              <select
                disabled={isLocked}
                value={form.stage}
                onChange={(e) => updateField("stage", e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
              >
                <option value="">Select stage</option>
                <option value="idea">Idea</option>
                <option value="mvp">MVP</option>
                <option value="revenue">Revenue</option>
              </select>
            </Field>
            <Field label="Location" required error={fieldErrors.location}>
              <Input
                maxLength={120}
                disabled={isLocked}
                value={form.location}
                onChange={(e) => updateField("location", e.target.value)}
                placeholder="City, State"
              />
            </Field>
            <Field label="Founded On" error={fieldErrors.founded_on}>
              <Input
                type="date"
                disabled={isLocked}
                value={form.founded_on}
                onChange={(e) => updateField("founded_on", e.target.value)}
              />
            </Field>
            <Field
              label="Website"
              hint="Must start with https://"
              error={fieldErrors.website}
              className="sm:col-span-2"
            >
              <Input
                type="url"
                disabled={isLocked}
                value={form.website}
                onChange={(e) => updateField("website", e.target.value)}
                placeholder="https://yourcompany.com"
              />
            </Field>
          </div>
        </Card>

        {/* Product */}
        <Card id="section-product" className="p-6 flex flex-col gap-4 scroll-mt-6">
          <h2 className="text-base font-semibold text-text">Product</h2>
          <Field label="Problem Statement" required error={fieldErrors.problem}>
            <TextArea
              rows={3}
              disabled={isLocked}
              value={form.problem}
              onChange={(e) => updateField("problem", e.target.value)}
              placeholder="What specific problem are you solving?"
            />
          </Field>
          <Field label="Solution" required error={fieldErrors.solution}>
            <TextArea
              rows={3}
              disabled={isLocked}
              value={form.solution}
              onChange={(e) => updateField("solution", e.target.value)}
              placeholder="How does your product solve it?"
            />
          </Field>
        </Card>

        {/* Traction */}
        <Card id="section-traction" className="p-6 flex flex-col gap-4 scroll-mt-6">
          <h2 className="text-base font-semibold text-text">Traction</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Annual Revenue (INR paise)"
              required
              hint={
                form.revenue !== "" && !Number.isNaN(Number(form.revenue))
                  ? `Formatted: ${formatInrPaise(Number(form.revenue))} (100 paise = ₹1; 0 counts as present)`
                  : "Integer paise (100 paise = ₹1; enter 0 if pre-revenue)"
              }
              error={fieldErrors.revenue}
            >
              <Input
                type="number"
                min={0}
                step={1}
                disabled={isLocked}
                value={form.revenue}
                onChange={(e) => updateField("revenue", e.target.value)}
                placeholder="0"
              />
            </Field>
            <Field
              label="Active Users Count"
              required
              hint="Enter 0 if pre-launch"
              error={fieldErrors.users_count}
            >
              <Input
                type="number"
                min={0}
                step={1}
                disabled={isLocked}
                value={form.users_count}
                onChange={(e) => updateField("users_count", e.target.value)}
                placeholder="0"
              />
            </Field>
          </div>
        </Card>

        {/* Team */}
        <Card id="section-team" className="p-6 flex flex-col gap-4 scroll-mt-6">
          <h2 className="text-base font-semibold text-text">Team</h2>
          <Field
            label="Team Size"
            required
            hint="Minimum 1"
            error={fieldErrors.team_size}
            className="max-w-xs"
          >
            <Input
              type="number"
              min={1}
              step={1}
              disabled={isLocked}
              value={form.team_size}
              onChange={(e) => updateField("team_size", e.target.value)}
              placeholder="e.g. 5"
            />
          </Field>
        </Card>

        {/* Market */}
        <Card id="section-market" className="p-6 flex flex-col gap-4 scroll-mt-6">
          <h2 className="text-base font-semibold text-text">Market</h2>
          <Field label="Target Market" required error={fieldErrors.target_market}>
            <TextArea
              rows={2}
              disabled={isLocked}
              value={form.target_market}
              onChange={(e) => updateField("target_market", e.target.value)}
            />
          </Field>
          <Field label="Business Model" required error={fieldErrors.business_model}>
            <TextArea
              rows={2}
              disabled={isLocked}
              value={form.business_model}
              onChange={(e) => updateField("business_model", e.target.value)}
            />
          </Field>
          <Field label="Competitors" required error={fieldErrors.competitors}>
            <TextArea
              rows={2}
              disabled={isLocked}
              value={form.competitors}
              onChange={(e) => updateField("competitors", e.target.value)}
            />
          </Field>
        </Card>

        {/* Funding & Shareholding */}
        <Card id="section-funding" className="p-6 flex flex-col gap-6 scroll-mt-6">
          <h2 className="text-base font-semibold text-text">
            Funding &amp; Shareholding
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Ask Amount (INR paise)"
              required
              hint={
                form.ask_amount !== "" && !Number.isNaN(Number(form.ask_amount))
                  ? `Formatted: ${formatInrPaise(Number(form.ask_amount))} (100 paise = ₹1)`
                  : "Positive integer paise (100 paise = ₹1)"
              }
              error={fieldErrors.ask_amount}
            >
              <Input
                type="number"
                min={1}
                step={1}
                disabled={isLocked}
                value={form.ask_amount}
                onChange={(e) => updateField("ask_amount", e.target.value)}
              />
            </Field>
            <Field
              label="Equity Offered (%)"
              required
              hint="0 to 100"
              error={fieldErrors.equity_offered}
            >
              <Input
                type="number"
                min={0}
                max={100}
                step="0.01"
                disabled={isLocked}
                value={form.equity_offered}
                onChange={(e) => updateField("equity_offered", e.target.value)}
              />
            </Field>
          </div>

          <Field label="Use of Funds" required error={fieldErrors.use_of_funds}>
            <TextArea
              rows={2}
              disabled={isLocked}
              value={form.use_of_funds}
              onChange={(e) => updateField("use_of_funds", e.target.value)}
            />
          </Field>

          {/* Shareholding rows */}
          <div id="section-shareholding" className="flex flex-col gap-3 pt-2 border-t border-border-soft scroll-mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-text">
                  Shareholding <span className="text-risk-text">*</span>
                </h3>
                <p className="text-xs text-text-muted">
                  Must have at least 1 row and sum to 100% (current total:{" "}
                  <span className="font-semibold tabular-nums">
                    {shareholdingSum.toFixed(2)}%
                  </span>
                  ).
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isLocked || form.shareholding.length >= 100}
                onClick={() =>
                  updateField("shareholding", [
                    ...form.shareholding,
                    { holder_name: "", percentage: "" },
                  ])
                }
              >
                <Plus size={14} aria-hidden="true" />
                Add Holder
              </Button>
            </div>

            {fieldErrors.shareholding && (
              <p className="text-xs text-risk-text" role="alert">
                {fieldErrors.shareholding}
              </p>
            )}

            {form.shareholding.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-[1fr_140px_auto] gap-3 items-start"
              >
                <Input
                  maxLength={120}
                  disabled={isLocked}
                  placeholder="Holder name (e.g. Founders)"
                  value={row.holder_name}
                  onChange={(e) => {
                    const next = [...form.shareholding];
                    next[idx] = { ...next[idx], holder_name: e.target.value };
                    updateField("shareholding", next);
                  }}
                />
                <Input
                  type="number"
                  min={0.01}
                  max={100}
                  step="0.01"
                  disabled={isLocked}
                  placeholder="%"
                  value={row.percentage}
                  onChange={(e) => {
                    const next = [...form.shareholding];
                    next[idx] = { ...next[idx], percentage: e.target.value };
                    updateField("shareholding", next);
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isLocked}
                  aria-label="Remove shareholding row"
                  onClick={() =>
                    updateField(
                      "shareholding",
                      form.shareholding.filter((_, i) => i !== idx)
                    )
                  }
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
          </div>

          {/* Funding history rows */}
          <div className="flex flex-col gap-3 pt-2 border-t border-border-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-text">
                  Funding History (optional)
                </h3>
                <p className="text-xs text-text-muted">
                  Previous rounds raised. Amount in INR paise.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isLocked || form.funding_history.length >= 100}
                onClick={() =>
                  updateField("funding_history", [
                    ...form.funding_history,
                    { round_name: "", amount: "", investors: "", raised_on: "" },
                  ])
                }
              >
                <Plus size={14} aria-hidden="true" />
                Add Round
              </Button>
            </div>

            {fieldErrors.funding_history && (
              <p className="text-xs text-risk-text" role="alert">
                {fieldErrors.funding_history}
              </p>
            )}

            {form.funding_history.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_140px_1fr_140px_auto] gap-3 items-start rounded-lg border border-border-soft p-3 bg-surface-muted/50"
              >
                <Input
                  maxLength={80}
                  disabled={isLocked}
                  placeholder="Round (e.g. Seed)"
                  value={row.round_name}
                  onChange={(e) => {
                    const next = [...form.funding_history];
                    next[idx] = { ...next[idx], round_name: e.target.value };
                    updateField("funding_history", next);
                  }}
                />
                <Input
                  type="number"
                  min={0}
                  step={1}
                  disabled={isLocked}
                  placeholder="Amount (paise)"
                  value={row.amount}
                  onChange={(e) => {
                    const next = [...form.funding_history];
                    next[idx] = { ...next[idx], amount: e.target.value };
                    updateField("funding_history", next);
                  }}
                />
                <Input
                  maxLength={300}
                  disabled={isLocked}
                  placeholder="Investors"
                  value={row.investors}
                  onChange={(e) => {
                    const next = [...form.funding_history];
                    next[idx] = { ...next[idx], investors: e.target.value };
                    updateField("funding_history", next);
                  }}
                />
                <Input
                  type="date"
                  disabled={isLocked}
                  value={row.raised_on}
                  onChange={(e) => {
                    const next = [...form.funding_history];
                    next[idx] = { ...next[idx], raised_on: e.target.value };
                    updateField("funding_history", next);
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isLocked}
                  aria-label="Remove funding round"
                  onClick={() =>
                    updateField(
                      "funding_history",
                      form.funding_history.filter((_, i) => i !== idx)
                    )
                  }
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
          </div>
        </Card>

        {/* Roadmap */}
        <Card id="section-roadmap" className="p-6 flex flex-col gap-4 scroll-mt-6">
          <h2 className="text-base font-semibold text-text">Roadmap</h2>
          <Field label="1-Year Roadmap" required error={fieldErrors.roadmap_1y}>
            <TextArea
              rows={2}
              disabled={isLocked}
              value={form.roadmap_1y}
              onChange={(e) => updateField("roadmap_1y", e.target.value)}
            />
          </Field>
          <Field label="3-Year Roadmap" required error={fieldErrors.roadmap_3y}>
            <TextArea
              rows={2}
              disabled={isLocked}
              value={form.roadmap_3y}
              onChange={(e) => updateField("roadmap_3y", e.target.value)}
            />
          </Field>
          <Field label="Growth Plan" required error={fieldErrors.growth_plan}>
            <TextArea
              rows={2}
              disabled={isLocked}
              value={form.growth_plan}
              onChange={(e) => updateField("growth_plan", e.target.value)}
            />
          </Field>
        </Card>

        {/* Files */}
        <Card id="section-files" className="p-6 flex flex-col gap-5 scroll-mt-6">
          <div>
            <h2 className="text-base font-semibold text-text">
              Files &amp; Pitch Video
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Upload supporting documents, and optionally add a pitch video for +4% completion.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-4 flex flex-col gap-4">
            <Field
              label="Pitch video link (recommended)"
              hint="Paste an https:// link from YouTube, Google Drive, or Loom. Optional (+4% completion)."
              error={fieldErrors.video_url}
            >
              <Input
                type="url"
                disabled={isLocked}
                value={form.video_url}
                onChange={(e) => updateField("video_url", e.target.value)}
                placeholder="https://youtube.com/... or https://loom.com/..."
              />
            </Field>

            <FileUploadControl
              kind="video"
              titleOverride="Upload a file instead (mp4 or webm, up to 200 MB)"
              hintOverride="Use this if you prefer uploading a video file directly instead of pasting a link."
              value={form.video_url}
              disabled={isLocked}
              toast={toast}
              onUploaded={(url) => updateField("video_url", url)}
              onRemoved={() => updateField("video_url", "")}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><CompanyLogo name={form.company_name} logoUrl={form.logo_url} /><FileUploadControl
              kind="logo"
              value={form.logo_url}
              disabled={isLocked}
              toast={toast}
              onUploaded={(url) => updateField("logo_url", url)}
              onRemoved={() => updateField("logo_url", "")}
            /></div>
            <FileUploadControl
              kind="deck"
              value={form.deck_url}
              disabled={isLocked}
              toast={toast}
              onUploaded={(url) => updateField("deck_url", url)}
              onRemoved={() => updateField("deck_url", "")}
            />
            <FileUploadControl
              kind="financials"
              value={form.financials_url}
              disabled={isLocked}
              toast={toast}
              onUploaded={(url) => updateField("financials_url", url)}
              onRemoved={() => updateField("financials_url", "")}
            />
          </div>
        </Card>

        {/* Bottom Save / Submit bar */}
        <div className="flex flex-col sm:items-end gap-1.5 pt-2">
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button
              type="submit"
              variant="secondary"
              disabled={isLocked}
              loading={saveMutation.isPending}
            >
              Save Profile
            </Button>
            <Button
              type="button"
              variant="cta"
              disabled={!canSubmit}
              onClick={() => setSubmitModalOpen(true)}
            >
              Submit for AI Review
            </Button>
          </div>
          <SubmitDisabledReason
            canSubmit={canSubmit}
            isLocked={isLocked}
            dirty={dirty}
            missingRequired={missingRequired}
            onJump={jumpToSection}
          />
        </div>
      </form>

      {/* Confirm Submit Modal */}
      <Modal
        open={submitModalOpen}
        onClose={() => {
          if (!submitMutation.isPending) setSubmitModalOpen(false);
        }}
        title="Submit profile for AI review?"
        description="Your profile will be locked for editing while the AI evaluation runs."
        footer={
          <>
            <Button
              variant="secondary"
              disabled={submitMutation.isPending}
              onClick={() => setSubmitModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="cta"
              loading={submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
            >
              Confirm Submit
            </Button>
          </>
        }
      >
        <p className="text-sm text-text">
          Once submitted, your startup status will change to{" "}
          <strong>under_review</strong>. You can track progress on the AI
          Evaluation page.
        </p>
      </Modal>
    </div>
  );
}
