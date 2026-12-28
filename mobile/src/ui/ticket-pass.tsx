// A ticket as its holder shows it at the door: what it is, its QR code and its code.
import { StyleSheet, View } from "react-native";
import { TICKET_LABEL, type TicketKind } from "@/lib/tickets";
import { color, radius } from "~/theme";
import { Chip } from "~/ui/bits";
import { Code, Qr } from "~/ui/code";
import { Row } from "~/ui/press";
import { T } from "~/ui/text";

const doorTime = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });

export function TicketPass({ ticket, children }: {
  ticket: { code: string; kind: TicketKind; checkedInAt: Date | null; fromGiveaway: boolean; qr: string | null };
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.pass}>
      <T size={12} weight="bold" tone="vip" caps={0.1}>{TICKET_LABEL[ticket.kind]}{ticket.fromGiveaway ? " · giveaway" : ""}</T>
      {children}
      {ticket.checkedInAt ? <Chip tint={color.goTint} tone="go" style={{ marginTop: 8 }}>In at {doorTime(ticket.checkedInAt)}</Chip> : ticket.qr && (
        <Row style={styles.door}>
          <Qr svg={ticket.qr} label={`Ticket code ${ticket.code}`} />
          <View style={{ flex: 1 }}>
            <Code>{ticket.code}</Code>
            <T size={12} tone="muted" leading={1.6}>Show this at the door. Staff scan it, or read them the code.</T>
          </View>
        </Row>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pass: { borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: 16 },
  door: { marginTop: 16, paddingTop: 16, gap: 16, borderTopWidth: 1, borderColor: color.line },
});
