import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { api } from "../../lib/api";

export function NotificationBell() {
  const [visible, setVisible] = useState(() =>
    typeof document === "undefined" ? true : document.visibilityState === "visible"
  );

  const countQuery = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: async () => {
      const res = await api.get("/notifications/unread-count");
      if (res.error) throw res.error;
      return Number(res.data?.count ?? 0);
    },
    refetchInterval: visible ? 45_000 : false,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    function onVisibilityChange() {
      const isVis = document.visibilityState === "visible";
      setVisible(isVis);
      if (isVis) {
        countQuery.refetch();
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [countQuery]);

  const count = countQuery.data ?? 0;

  return (
    <Link
      to="/notifications"
      aria-label={count > 0 ? `Notifications (${count} unread)` : "Notifications"}
      className="relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md text-text hover:text-primary hover:bg-surface-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Bell size={18} aria-hidden="true" />
      {count > 0 && (
        <span
          className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-surface text-[11px] font-semibold leading-[18px] text-center tabular-nums"
          aria-hidden="true"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
