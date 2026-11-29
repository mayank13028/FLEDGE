import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { criterionLabel } from "../../lib/format";
import { Button, Card } from "../../components/ui";

export function SpotlightConsent({ status }) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["founder", "spotlight", status],
    queryFn: async () => {
      const result = await api.get("/founder/spotlight");
      if (result.error) throw result.error;
      return result.data;
    },
  });
  const change = useMutation({
    mutationFn: async preview => {
      const result = preview
        ? await api.put("/founder/spotlight", { evaluation_id: preview.evaluation_id, company_name: preview.company_name })
        : await api.delete("/founder/spotlight");
      if (result.error) throw result.error;
    },
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ["founder", "spotlight"] }),
      client.invalidateQueries({ queryKey: ["public", "spotlight"] }),
    ]),
  });

  const { preview, approved, has_consent: hasConsent } = query.data ?? {};
  if (query.isPending || (!query.error && !preview && !hasConsent)) return null;
  return <Card className="p-5 space-y-3">
    <h2 className="font-semibold text-text">Public startup spotlight</h2>
    {query.error ? <Button variant="secondary" onClick={() => query.refetch()}>Retry spotlight settings</Button> : <>
      <p className="text-sm text-text-muted">Visitors can see the highest-scoring startup among those who opt in. Your approval applies to the company name and evaluation below. You can withdraw it at any time.</p>
      {preview && <div className="rounded-lg border border-border-soft p-4">
        <p className="font-semibold">{preview.company_name} · {preview.total_score} / 100</p>
        <dl className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">{Object.entries(preview.criteria_scores).map(([key, value]) =>
          <div key={key} className="flex justify-between gap-3 text-sm"><dt>{criterionLabel(key)}</dt><dd>{value} / 10</dd></div>)}</dl>
      </div>}
      {approved && <p role="status" className="text-sm text-success-text">Approved for the public spotlight.</p>}
      {change.error && <p role="alert" className="text-sm text-risk-text">{change.error.message}</p>}
      <div className="flex flex-wrap gap-3">
        {preview && !approved && <Button disabled={change.isPending} onClick={() => change.mutate(preview)}>Approve this public scorecard</Button>}
        {hasConsent && <Button variant="secondary" disabled={change.isPending} onClick={() => change.mutate(null)}>Withdraw spotlight consent</Button>}
      </div>
    </>}
  </Card>;
}
