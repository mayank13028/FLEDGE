import { memo, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, BookmarkCheck, MapPin } from "lucide-react";
import { clsx } from "clsx";
import {
  fetchProtectedFileBlobUrl,
  formatInrPaise,
  isProtectedFilePath,
  safeHttpUrl,
} from "../../lib/format";
import { Badge, Button, Card } from "../ui";
import { CategoryBadge } from "./CategoryBadge";
import { LockedOverlay } from "./LockedOverlay";

export function CardLogo({ logoUrl, companyName }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  const isFile = isProtectedFilePath(logoUrl);
  const extUrl = safeHttpUrl(logoUrl);

  useEffect(() => {
    setFailed(false);
    if (!isFile) {
      setSrc(extUrl);
      return;
    }
    let active = true;
    let objUrl = null;
    fetchProtectedFileBlobUrl(logoUrl)
      .then((u) => {
        if (!active) {
          URL.revokeObjectURL(u);
          return;
        }
        objUrl = u;
        setSrc(u);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [logoUrl, isFile, extUrl]);

  const initials = (companyName || "S")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  if (!src || failed) {
    return (
      <div
        className="h-12 w-12 shrink-0 rounded-full border border-border bg-surface-muted flex items-center justify-center text-sm font-semibold text-ink select-none"
        aria-hidden="true"
      >
        {initials || "S"}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${companyName || "Startup"} logo`}
      loading="lazy"
      width={48}
      height={48}
      onError={() => setFailed(true)}
      className="h-12 w-12 shrink-0 rounded-full border border-border object-cover bg-surface"
    />
  );
}

export const StartupCard = memo(function StartupCard({
  startup,
  isSaved = false,
  onToggleSave,
  saving = false,
}) {
  const navigate = useNavigate();
  const isPremium = startup.category === "premium";

  const inner = (
    <Card
      variant={isPremium ? "premium" : "default"}
      className={clsx(
        "p-5 h-full flex flex-col justify-between gap-4",
        !isPremium && "directory-entry",
        isPremium && "bg-premium-tint/20"
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <CardLogo
              logoUrl={startup.logo_url}
              companyName={startup.company_name}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-ink truncate">
                  {startup.company_name || "Startup"}
                </h3>
                <CategoryBadge category={startup.category} />
              </div>
              {startup.tagline && (
                <p className="text-xs text-text-muted line-clamp-2 mt-1">
                  {startup.tagline}
                </p>
              )}
            </div>
          </div>

          {onToggleSave && !startup.locked && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              aria-pressed={isSaved}
              aria-label={isSaved ? "Remove from saved" : "Save startup"}
              onClick={() => onToggleSave(startup.id, isSaved)}
              className="shrink-0 px-2"
            >
              {isSaved ? (
                <BookmarkCheck size={17} className="text-primary" aria-hidden="true" />
              ) : (
                <Bookmark size={17} className="text-text-muted" aria-hidden="true" />
              )}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {startup.sector && <Badge>{startup.sector}</Badge>}
          {startup.stage && <Badge variant="primary">{startup.stage}</Badge>}
          {startup.location && (
            <Badge>
              <MapPin size={11} aria-hidden="true" />
              {startup.location}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-border-soft">
        <div className="flex items-baseline gap-4">
          {startup.ask_amount != null && (
            <div>
              <p className="text-[11px] text-text-muted">Ask</p>
              <p className="text-sm font-semibold text-ink tabular-nums">
                {formatInrPaise(startup.ask_amount)}
              </p>
            </div>
          )}
          {startup.ai_evaluation?.total_score != null && (
            <div>
              <p className="text-[11px] text-text-muted">AI Score</p>
              <p className="text-sm font-semibold text-ink tabular-nums">
                {Math.round(startup.ai_evaluation.total_score)} / 100
              </p>
            </div>
          )}
        </div>

        {startup.id && !startup.locked && (
          <Link
            to={`/startups/${startup.id}`}
            className="inline-flex items-center justify-center min-h-[40px] rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-white hover:bg-primary-dark"
          >
            View Details
          </Link>
        )}
      </div>
    </Card>
  );

  if (startup.locked) {
    return (
      <LockedOverlay
        locked
        askRange={startup.ask_range}
        tagline={startup.tagline}
        sector={startup.sector}
        stage={startup.stage}
        onUpgrade={() => navigate("/investor/subscription")}
        className="h-full"
      >
        {inner}
      </LockedOverlay>
    );
  }

  return inner;
});
