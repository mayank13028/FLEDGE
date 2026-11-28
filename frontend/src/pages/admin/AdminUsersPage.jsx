import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, EmptyState, Modal, Skeleton, useToast } from "../../components/ui";

export default function AdminUsersPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detail, setDetail] = useState(null);
  const { toast } = useToast();
  const abortRef = useRef(null);

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    api.get(`/admin/users?page=${page}&limit=20`)
      .then(({ data, meta: m, error: e }) => {
        if (ctrl.signal.aborted) return;
        if (e) { setError(e.message || "Failed to load users."); return; }
        setItems(data ?? []);
        setMeta(m);
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [page]);

  useEffect(() => { load(); }, [load]);

  async function openDetail(id) {
    setDetail({ _loading: true });
    const { data, error: e } = await api.get(`/admin/users/${id}`);
    if (e) { toast({ message: e.message || "Failed to load user.", variant: "error" }); setDetail(null); return; }
    setDetail(data);
  }

  async function toggle(user, activate) {
    const path = `/admin/users/${user.id}/${activate ? "activate" : "deactivate"}`;
    const { error: e } = await api.post(path, {});
    if (e) {
      if (e.code === "SELF_DEACTIVATION") {
        toast({ message: "You cannot deactivate your own account.", variant: "error" });
      } else {
        toast({ message: e.message || "Action failed.", variant: "error" });
      }
      return;
    }
    toast({ message: `User ${activate ? "activated" : "deactivated"}.`, variant: "success" });
    setDetail(null);
    load();
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">User Management</h1>

      {error && <p className="text-sm text-risk-text mb-4">{error}</p>}

      {loading ? (
        <ul className="space-y-3">
          {[...Array(6)].map((_, i) => <li key={i} className="border border-border-soft rounded-lg p-4"><Skeleton className="h-5 w-48 mb-2" /><Skeleton className="h-4 w-32" /></li>)}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState title="No users found" />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[500px]">
              <thead>
                <tr className="border-b border-border-soft">
                  {["Name", "Role", "Verified", "Active", "Since", ""].map(h => (
                    <th key={h} className="text-left py-2 pr-4 text-text-muted font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map(u => (
                  <tr key={u.id} className="border-b border-border-soft hover:bg-surface-muted">
                    <td className="py-2 pr-4 text-text">{u.name}</td>
                    <td className="py-2 pr-4 text-text capitalize">{u.role}</td>
                    <td className="py-2 pr-4">
                      <span className={`text-xs font-medium ${u.is_verified ? "text-success-text" : "text-risk-text"}`}>
                        {u.is_verified ? "Yes" : "No"}
                      </span>
                    </td>
                    <td className="py-2 pr-4">
                      <span className={`text-xs font-medium ${u.is_active ? "text-success-text" : "text-text-muted"}`}>
                        {u.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-2 pr-4 text-text-muted text-xs">{formatDate(u.created_at)}</td>
                    <td className="py-2">
                      <button onClick={() => openDetail(u.id)}
                        className="text-xs text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded min-h-[36px] px-1">
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <Button variant="secondary" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
              <span className="text-sm text-text-muted">Page {meta.page} of {meta.totalPages}</span>
              <Button variant="secondary" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= meta.totalPages}>Next</Button>
            </div>
          )}
        </>
      )}

      {detail && (
        <Modal open onClose={() => setDetail(null)} title="User detail">
          {detail._loading ? (
            <div className="space-y-3 py-2"><Skeleton className="h-5 w-48" /><Skeleton className="h-4 w-64" /></div>
          ) : (
            <div className="space-y-4">
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                {[
                  ["Name", detail.name],
                  ["Email", detail.email],
                  ["Phone", detail.phone || "—"],
                  ["Role", <span className="capitalize">{detail.role}</span>],
                  ["Verified", detail.is_verified ? "Yes" : "No"],
                  ["Active", detail.is_active ? "Yes" : "No"],
                  ["Joined", formatDate(detail.created_at)],
                  ["Last login", formatDate(detail.last_login_at) || "Never"],
                ].map(([k, v]) => (
                  <><dt key={`dt-${k}`} className="text-text-muted">{k}</dt><dd key={`dd-${k}`} className="text-text font-medium">{v}</dd></>
                ))}
              </dl>
              <div className="flex gap-3 flex-wrap pt-2">
                {!detail.is_active && (
                  <Button variant="primary" size="sm" onClick={() => toggle(detail, true)}>Activate</Button>
                )}
                {detail.is_active && (
                  <Button variant="secondary" size="sm" onClick={() => toggle(detail, false)}>Deactivate</Button>
                )}
                <Button variant="ghost" onClick={() => setDetail(null)}>Close</Button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </main>
  );
}
