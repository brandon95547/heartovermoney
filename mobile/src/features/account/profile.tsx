// Profile: who is signed in, the ways to what they own, their sales and their orders.
import { StyleSheet, View } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { kindLabel, money } from "@/lib/format";
import { isSuperOptimistic, tierById } from "@/lib/membership";
import { useUser } from "~/lib/me";
import { useScreen } from "~/lib/use-screen";
import { color } from "~/theme";
import { Chip, Initial } from "~/ui/bits";
import { ChevronRight, Settings } from "~/ui/icons";
import { Loaded } from "~/ui/page";
import { Go, IconButton, Row } from "~/ui/press";
import { H, SectionLabel, T } from "~/ui/text";
import { MemberPage } from "~/features/account/member";
import { SignOut } from "~/features/account/sign-out";

const day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });

export function Profile() {
  const screen = useScreen("profile", {});
  const user = useUser();
  return (
    <MemberPage title="Profile" screen={screen} style={{ gap: 24 }}
      right={<IconButton label="Settings" to="/settings"><Settings size={24} color={color.ink} strokeWidth={1.5} /></IconButton>}>
      {user && <Who user={user} />}
      {user && <Ways user={user} />}
      <Loaded screen={screen}>{(data) => <Dealings data={data} />}</Loaded>
      {user && <SignOut />}
    </MemberPage>
  );
}

type User = NonNullable<ReturnType<typeof useUser>>;

function Who({ user }: { user: User }) {
  return (
    <Row style={{ gap: 16 }}>
      <Initial name={user.displayName} size={56} />
      <View style={{ flex: 1, gap: 2 }}>
        <H size={18} weight="semibold">{user.displayName}</H>
        <T tone="muted">@{user.username}{user.tagline ? ` · ${user.tagline}` : ""}</T>
        {user.isVip && <Chip tint={color.vip} tone="paper" style={{ marginTop: 4 }}>{isSuperOptimistic(user.membershipTier) ? "Super Optimistic VIP" : "VIP"}</Chip>}
      </View>
    </Row>
  );
}

function Ways({ user }: { user: User }) {
  const ways: [string, string, string][] = [
    ["/vault", "Vault", "Your collection"],
    ["/profile/cards", "My cards", "Cards and tickets"],
    // A Super Optimistic VIP's tier is said beside the name already.
    ["/membership", "Membership", isSuperOptimistic(user.membershipTier) ? "" : tierById(user.membershipTier)?.name ?? "Join"],
    ["/posts", "The next event", ""],
    // The team's own pages stay on the website; these open it, signed in.
    ...(user.role === "admin" ? [["/admin", "Admin panel", "Staff"], ["/admin/check-in", "Door check-in", "Staff"]] as [string, string, string][] : []),
  ];
  return (
    <View style={styles.list}>
      {ways.map(([to, label, note]) => (
        <Go key={to} to={to} label={note ? `${label}, ${note}` : label} style={styles.line}>
          <Row style={{ gap: 8 }}>
            <T style={{ flex: 1 }}>{label}</T>
            {!!note && <T tone="muted">{note}</T>}
            <ChevronRight size={16} color={color.muted} strokeWidth={2} />
          </Row>
        </Go>
      ))}
    </View>
  );
}

const named = (kind: string) => (kind === "auction" ? "Auction lot" : kindLabel[kind] ?? kind.charAt(0).toUpperCase() + kind.slice(1));
const standing = (status: string) => (status === "refunded" ? " · refunded" : status === "pending" ? " · payment due" : "");

function Dealings({ data: { orders, sales } }: { data: ScreenData<"profile"> }) {
  return (
    <>
      {sales.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionLabel>Your sales</SectionLabel>
          <View style={styles.list}>
            {sales.map((s) => <Row key={s.label} style={[styles.line, { gap: 8 }]}><T style={{ flex: 1 }}>{s.label} · {s.items} sold</T><T weight="semibold">{money(s.cents)}</T></Row>)}
          </View>
        </View>
      )}
      <View style={{ gap: 12 }}>
        <SectionLabel>Orders</SectionLabel>
        {orders.length ? (
          <View style={styles.list}>
            {orders.map((o) => (
              <Go key={o.id} to={`/orders/${o.id}`} style={styles.line}>
                <Row style={{ gap: 8 }}>
                  <T style={{ flex: 1 }}>{named(o.kind)} · {day(o.createdAt)}{standing(o.status)}</T>
                  <T weight="semibold">{money(o.totalCents, { cents: true })}</T>
                </Row>
              </Go>
            ))}
          </View>
        ) : <T tone="muted">No orders yet.</T>}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  list: { borderTopWidth: 1, borderColor: color.line },
  line: { paddingVertical: 14, minHeight: 48, borderBottomWidth: 1, borderColor: color.line },
});
