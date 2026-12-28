// A piece's certificate of authenticity. Anyone with its code can open it; only its owner is
// told that it is theirs.
import { StyleSheet, View } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { kindLabel } from "@/lib/format";
import { useScreen } from "~/lib/use-screen";
import { color, radius, size } from "~/theme";
import { Chip } from "~/ui/bits";
import { Code, Qr } from "~/ui/code";
import { BadgeCheck, ChevronRight } from "~/ui/icons";
import { Logo } from "~/ui/logo";
import { Loaded, Page } from "~/ui/page";
import { Picture, useColumn } from "~/ui/picture";
import { Go, Row } from "~/ui/press";
import { H, SectionLabel, T } from "~/ui/text";

const PAD = 20;
const date = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });

export function Certificate({ code }: { code: string }) {
  const screen = useScreen("certificate", { id: code });
  return (
    <Page title="Certificate" back="/vault" screen={screen} style={{ gap: 16 }}>
      <Loaded screen={screen}>{(data) => <Paper data={data} />}</Loaded>
    </Page>
  );
}

function Paper({ data: { certificate: c, yours, film, qr } }: { data: ScreenData<"certificate"> }) {
  const { width } = useColumn();
  return (
    <>
      <View style={styles.paper}>
        <Row style={{ justifyContent: "space-between" }}>
          <Logo size={44} />
          <T size={10} weight="bold" caps style={{ textAlign: "right" }}>{"Certificate of\nAuthenticity"}</T>
        </Row>
        <Picture src={c.images[0]} alt={c.title} width={width - 2 * (size.gutter + PAD + 2)} />
        {c.status === "void" ? <Chip tint={color.alertTint} tone="alert">Void: this certificate is no longer in good standing</Chip>
          : c.status === "damaged" ? <Chip tint={color.alertTint} tone="alert">Recorded as damaged</Chip>
          : <Row style={styles.verified}><BadgeCheck size={16} color={color.go} /><T size={12} weight="bold" tone="go">Verified authentic</T></Row>}
        <View style={{ gap: 4 }}>
          <H size={24} weight="bold" leading={1.2}>{c.title}</H>
          <T tone="muted">No. <T weight="bold">{c.number}</T> of {c.editionSize} · {kindLabel[c.kind]}</T>
        </View>
        <View style={styles.facts}>
          <Fact label="Artist" to={`/artists/${c.artistSlug}`}>{c.artistName}</Fact>
          <Fact label="City">{c.cityName}, {c.cityState}</Fact>
          <Fact label="Production date">{date(c.issuedAt)}</Fact>
          {!!c.songTitle && <Fact label="Song">{c.songTitle}</Fact>}
          <Fact label="Ownership record">{c.owners > 1 ? `${c.owners} owners` : "Original collector"}</Fact>
        </View>
        {!!c.story && <View style={{ gap: 8 }}><SectionLabel>Collection story</SectionLabel><T leading={1.6}>{c.story}</T></View>}
        <Go to={`/cities/${c.citySlug}`} style={styles.scan}>
          <Row style={{ gap: 16 }}>
            <Qr svg={qr} label={`The ${c.cityName} story`} size={96} />
            <T size={12} tone="muted" leading={1.6} style={{ flex: 1 }}>Scan to see the {c.cityName} story: the music, the people and the city behind this piece. <T size={12} weight="semibold" style={{ textDecorationLine: "underline" }}>Open it</T></T>
          </Row>
        </Go>
        {film && <Go to={`/films/${film.slug}`} style={styles.film}><T>Watch <T weight="semibold">{film.title}</T>, the film behind this collection</T></Go>}
        <Code size={11} tone="muted">{c.code}</Code>
      </View>
      {yours && (
        <Go to="/vault" style={styles.yours}>
          <Row style={{ gap: 8 }}>
            <T tone="paper" style={{ flex: 1 }}>This piece is in your collection. <T tone="paper" weight="semibold" style={{ textDecorationLine: "underline" }}>Open your Vault</T></T>
            <ChevronRight size={16} color={color.paper} />
          </Row>
        </Go>
      )}
      <T size={12} tone="muted" center>This edition is limited to {c.editionSize} and will never be reprinted in this size or format.</T>
    </>
  );
}

function Fact({ label, to, children }: { label: string; to?: string; children: React.ReactNode }) {
  const value = <T weight="semibold" style={to ? { textDecorationLine: "underline" } : undefined}>{children}</T>;
  return <View style={{ width: "47%" }}><T size={12} tone="muted">{label}</T>{to ? <Go to={to} hitSlop={12}>{value}</Go> : value}</View>;
}

const styles = StyleSheet.create({
  paper: { borderWidth: 2, borderColor: color.ink, borderRadius: radius.sm, padding: PAD, gap: 20 },
  verified: { alignSelf: "flex-start", gap: 6, backgroundColor: color.goTint, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  facts: { flexDirection: "row", flexWrap: "wrap", columnGap: "6%", rowGap: 16 },
  scan: { paddingTop: 20, borderTopWidth: 1, borderColor: color.line },
  film: { backgroundColor: color.fog, borderRadius: radius.md, padding: 16 },
  yours: { backgroundColor: color.ink, borderRadius: radius.md, padding: 16 },
});
