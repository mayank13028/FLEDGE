import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { Button, Modal, useToast } from "../ui";

const MAX_REASON = 1000;

export function ReportModal({
  open,
  onClose,
  targetStartupId,
  targetUserId,
  targetLabel,
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (cleanReason) => {
      const payload = { reason: cleanReason };
      if (targetStartupId != null) {
        payload.target_startup_id = Number(targetStartupId);
      } else if (targetUserId != null) {
        payload.target_user_id = Number(targetUserId);
      }
      const res = await api.post("/reports", payload);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      toast({ message: "Report submitted. Our team will review it.", variant: "success" });
      setReason("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["reports", "mine"] });
      onClose?.();
    },
    onError: (err) => {
      setError(err?.message || "Failed to submit report.");
    },
  });

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Please describe the issue.");
      return;
    }
    if (trimmed.length < 10) {
      setError("Please provide at least 10 characters.");
      return;
    }
    if (trimmed.length > MAX_REASON) {
      setError(`Reason must be at most ${MAX_REASON} characters.`);
      return;
    }
    setError("");
    mutation.mutate(trimmed);
  }

  function handleClose() {
    if (mutation.isPending) return;
    setError("");
    onClose?.();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={targetLabel ? `Report ${targetLabel}` : "Submit a report"}
      description="Reports are reviewed confidentially by the FLEDGE moderation team."
      footer={
        <>
          <Button variant="ghost" onClick={handleClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="report-modal-form"
            variant="primary"
            loading={mutation.isPending}
          >
            Submit report
          </Button>
        </>
      }
    >
      <form id="report-modal-form" onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="report-reason" className="text-sm font-medium text-text">
            Reason <span className="text-risk-text" aria-hidden="true">*</span>
          </label>
          <span className="text-xs text-text-muted tabular-nums">
            {reason.length} / {MAX_REASON}
          </span>
        </div>
        <textarea
          id="report-reason"
          rows={4}
          maxLength={MAX_REASON}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe misleading claims, policy violations, or suspicious activity..."
          className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />
        {error && (
          <p className="text-xs text-risk-text" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
