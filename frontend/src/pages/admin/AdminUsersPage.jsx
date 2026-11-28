import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, Card, ConfirmModal, DataTable, Input, Modal, Skeleton, useToast } from "../../components/ui";

export default function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [confirmToggle, setConfirmToggle] = useState(null); // { user, activate: boolean }
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const usersQuery = useQuery({
    queryKey: ["admin", "users", page],
    queryFn: async () => {
      const res = await api.get(`/admin/users?page=${page}&limit=20`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "user", selectedId],
    enabled: selectedId != null,
    queryFn: async () => {
      const res = await api.get(`/admin/users/${selectedId}`);
      if (res.error) throw res.error;
      return res.data;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, activate }) => {
      const path = `/admin/users/${id}/${activate ? "activate" : "deactivate"}`;
      const res = await api.post(path, {});
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: (_data, vars) => {
      toast({
        message: `User ${vars.activate ? "activated" : "deactivated"}.`,
        variant: "success",
      });
      setConfirmToggle(null);
      setSelectedId(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "user", vars.id] });
    },
    onError: (err) => {
      if (err?.code === "SELF_DEACTIVATION") {
        toast({ message: "You cannot deactivate your own account.", variant: "error" });
      } else {
        toast({ message: err?.message || "Action failed.", variant: "error" });
      }
    },
  });

  const filtered = useMemo(() => {
    const items = usersQuery.data?.items ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((u) => {
      if (q && !String(u.name || "").toLowerCase().includes(q) && !String(u.id).includes(q)) {
        return false;
      }
      if (roleFilter && u.role !== roleFilter) return false;
      if (activeFilter === "active" && !u.is_active) return false;
      if (activeFilter === "inactive" && u.is_active) return false;
      return true;
    });
  }, [usersQuery.data, search, roleFilter, activeFilter]);

  const columns = [
    {
      key: "name",
      header: "Name",
      render: (u) => <span className="font-medium text-text">{u.name || "—"}</span>,
    },
    {
      key: "role",
      header: "Role",
      render: (u) => <span className="capitalize">{u.role}</span>,
    },
    {
      key: "is_verified",
      header: "Verified",
      render: (u) => (
        <span className={`text-xs font-medium ${u.is_verified ? "text-success-text" : "text-risk-text"}`}>
          {u.is_verified ? "Yes" : "No"}
        </span>
      ),
    },
    {
      key: "is_active",
      header: "Active",
      render: (u) => (
        <span className={`text-xs font-medium ${u.is_active ? "text-success-text" : "text-text-muted"}`}>
          {u.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Joined",
      render: (u) => <span className="text-xs text-text-muted">{formatDate(u.created_at)}</span>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (u) => (
        <Button variant="secondary" size="sm" onClick={() => setSelectedId(u.id)}>
          View
        </Button>
      ),
    },
  ];

  const user = detailQuery.data;

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">User Management</h1>

      {/* Search & filters (client-side on current page per contract) */}
      <div className="flex flex-wrap items-end gap-3 mb-5">
        <div className="flex-1 min-w-[200px] max-w-xs">
          <label htmlFor="user-search" className="text-xs text-text-muted block mb-1">
            Filter current page
          </label>
          <Input
            id="user-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or user ID..."
          />
        </div>
        <div>
          <label htmlFor="user-role" className="text-xs text-text-muted block mb-1">
            Role
          </label>
          <select
            id="user-role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="border border-border rounded px-3 py-2 text-sm text-text bg-surface min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <option value="">All roles</option>
            <option value="founder">Founder</option>
            <option value="investor">Investor</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div>
          <label htmlFor="user-active" className="text-xs text-text-muted block mb-1">
            Status
          </label>
          <select
            id="user-active"
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="border border-border rounded px-3 py-2 text-sm text-text bg-surface min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      {usersQuery.error && (
        <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {usersQuery.error?.message || "Failed to load users."}
          </p>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={filtered}
        loading={usersQuery.isLoading}
        emptyTitle="No users found"
        meta={usersQuery.data?.meta}
        onPageChange={setPage}
      />

      {/* User Detail Modal */}
      <Modal
        open={selectedId != null}
        onClose={() => setSelectedId(null)}
        title="User Details"
      >
        {detailQuery.isLoading || !user ? (
          <div className="space-y-3 py-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
        ) : detailQuery.error ? (
          <p className="text-sm text-risk-text">
            {detailQuery.error?.message || "Failed to load user details."}
          </p>
        ) : (
          <div className="space-y-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-text-muted">Name</dt>
              <dd className="text-text font-medium">{user.name}</dd>
              <dt className="text-text-muted">Email</dt>
              <dd className="text-text font-medium break-all">{user.email}</dd>
              <dt className="text-text-muted">Phone</dt>
              <dd className="text-text font-medium">{user.phone || "—"}</dd>
              <dt className="text-text-muted">Role</dt>
              <dd className="text-text font-medium capitalize">{user.role}</dd>
              <dt className="text-text-muted">Verified</dt>
              <dd className="text-text font-medium">{user.is_verified ? "Yes" : "No"}</dd>
              <dt className="text-text-muted">Active</dt>
              <dd className="text-text font-medium">{user.is_active ? "Yes" : "No"}</dd>
              <dt className="text-text-muted">Joined</dt>
              <dd className="text-text font-medium">{formatDate(user.created_at)}</dd>
              <dt className="text-text-muted">Last login</dt>
              <dd className="text-text font-medium">{formatDate(user.last_login_at) || "Never"}</dd>
            </dl>
            <div className="flex flex-wrap gap-3 pt-2">
              {user.is_active ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmToggle({ user, activate: false })}
                >
                  Deactivate
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setConfirmToggle({ user, activate: true })}
                >
                  Activate
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmToggle)}
        onClose={() => !toggleMutation.isPending && setConfirmToggle(null)}
        onConfirm={() =>
          toggleMutation.mutate({
            id: confirmToggle.user.id,
            activate: confirmToggle.activate,
          })
        }
        loading={toggleMutation.isPending}
        variant={confirmToggle?.activate ? "primary" : "secondary"}
        title={confirmToggle?.activate ? "Activate user?" : "Deactivate user?"}
        description={
          confirmToggle?.activate
            ? `Restore account access for ${confirmToggle?.user?.name}.`
            : `Revoke account access for ${confirmToggle?.user?.name}. They will no longer be able to sign in.`
        }
        confirmLabel={confirmToggle?.activate ? "Activate" : "Deactivate"}
      />
    </main>
  );
}
