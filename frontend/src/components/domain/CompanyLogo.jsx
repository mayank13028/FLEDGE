import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import {
  fetchProtectedFileBlobUrl,
  isProtectedFilePath,
} from "../../lib/format";

const sizes = { sm: "h-8 w-8", md: "h-12 w-12", lg: "h-16 w-16" };
const colors = [
  "bg-primary-tint",
  "bg-ai-bg",
  "bg-premium-tint",
  "bg-success-tint",
  "bg-accent",
];

async function resolveUpload(url) {
  const signed = await api.post("/files/presign", { id: Number(url.slice(7)) });
  if (signed.error?.code === "LOCAL_STORAGE")
    return fetchProtectedFileBlobUrl(url);
  if (signed.error || !/^https:\/\//i.test(signed.data?.url))
    throw new Error("Logo unavailable");
  return signed.data.url;
}

function LogoImage({ url, name, fallback }) {
  const protectedFile = isProtectedFilePath(url);
  const [blob, setBlob] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!protectedFile) return;
    let active = true;
    let objectUrl;
    resolveUpload(url)
      .then((result) => {
        if (!active) return URL.revokeObjectURL(result);
        objectUrl = result;
        setBlob(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, protectedFile]);
  const src = protectedFile ? blob : url;
  return src && !failed ? (
    <img
      src={src}
      alt={name + " logo"}
      loading="lazy"
      decoding="async"
      className="h-full w-full object-contain bg-surface"
      onError={() => setFailed(true)}
    />
  ) : (
    fallback
  );
}

export function CompanyLogo({ name, logoUrl, size = "md" }) {
  const label = name?.trim() || "Startup";
  const initials = label
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const color = [...label].reduce(
    (hash, ch) => (hash * 31 + ch.codePointAt(0)) >>> 0,
    0,
  );
  const valid =
    isProtectedFilePath(logoUrl) ||
    /^\/logos\/[a-z0-9-]+\.svg$/.test(logoUrl) ||
    /^https:\/\//i.test(logoUrl);
  return (
    <span
      className={
        sizes[size] +
        " inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border text-sm font-semibold text-ink " +
        (name ? colors[color % colors.length] : "bg-surface-muted")
      }
    >
      {valid ? (
        <LogoImage
          key={logoUrl}
          url={logoUrl}
          name={label}
          fallback={initials}
        />
      ) : (
        initials
      )}
    </span>
  );
}
