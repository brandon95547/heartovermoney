// What people reported: photos and messages, open ones first. Removing a photo takes it off every
// wall (/admin/photos can put it back).
import type { Metadata } from "next";
import { Suspense } from "react";
import { settleReport } from "@/app/actions/admin/reports";
import { AdminTitle, Pill } from "@/components/admin-ui";
import { ArtImage } from "@/components/art-image";
import { Empty, Skeleton, buttonClass } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { listReports } from "@/lib/admin-queries";
import { REPORT_REASONS } from "@/lib/report-reasons";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <main className="p-5">
      <AdminTitle title="Reports" />
      <Suspense fallback={<Skeleton className="h-64" />}><Reports /></Suspense>
    </main>
  );
}

async function Reports() {
  await requireAdmin("/admin/reports");
  const reports = await listReports();
  if (!reports.length) return <Empty>Nothing has been reported. People report photos and messages with the … button on them.</Empty>;
  return (
    <ul className="space-y-4">
      {reports.map((r) => (
        <li key={r.id} className={`flex gap-4 rounded-md border p-4 text-sm ${r.handledAt ? "border-line opacity-70" : "border-ink"}`}>
          {r.image && <div className="relative size-24 shrink-0 overflow-hidden rounded-sm bg-mist"><ArtImage src={r.image} alt={r.caption || `Photo by @${r.person}`} sizes="96px" unoptimized={!!r.removedAt} /></div>}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <p><b>{REPORT_REASONS[r.reason]}</b><br />{r.image ? "Photo" : "Messages"} by @{r.person}</p>
              {r.handledAt ? <Pill tone="go">Handled</Pill> : <Pill tone="alert">Open</Pill>}
            </div>
            {(r.messageText || r.caption) && <p className="whitespace-pre-line break-words">{r.messageText || r.caption}</p>}
            <p className="text-xs text-muted">Reported by @{r.reporter} · {r.createdAt.toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" })}</p>
            {!r.handledAt && (
              <form action={settleReport} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={r.id} />
                {r.image && !r.removedAt && <button name="remove" value="1" className={buttonClass("black", "h-9 px-4 text-xs")}>Remove photo</button>}
                <button className={buttonClass("outline", "h-9 px-4 text-xs")}>{r.image && !r.removedAt ? "Keep it" : "Mark handled"}</button>
              </form>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
