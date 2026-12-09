// A ticket as its holder shows it at the door: what it is, its QR code and its code. Staff scan
// the QR (it opens the ticket on /admin/check-in), or read the code aloud.
import { TICKET_LABEL, type TicketKind } from "@/lib/tickets";

export function TicketPass({ ticket, qr, children }: {
  ticket: { code: string; kind: TicketKind; checkedInAt: Date | null; fromGiveaway: boolean };
  qr: string | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-line p-4">
      <p className="text-xs font-bold uppercase tracking-widest text-vip">{TICKET_LABEL[ticket.kind]}{ticket.fromGiveaway ? " · giveaway" : ""}</p>
      {children}
      {ticket.checkedInAt ? (
        <p className="mt-2 inline-block rounded bg-go/10 px-2 py-0.5 text-xs font-semibold text-go">
          In at {ticket.checkedInAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })}
        </p>
      ) : qr && (
        <div className="mt-4 flex items-center gap-4 border-t border-line pt-4">
          <span className="shrink-0" dangerouslySetInnerHTML={{ __html: qr }} role="img" aria-label={`Ticket code ${ticket.code}`} />
          <div className="text-xs leading-relaxed text-muted">
            <p className="font-mono text-sm font-bold text-ink">{ticket.code}</p>
            <p>Show this at the door. Staff scan it, or read them the code.</p>
          </div>
        </div>
      )}
    </div>
  );
}
