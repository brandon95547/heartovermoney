// Search: products, artists, collections and lots; or, in the Posts section, photos, events and
// stories. It answers as the person types.
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { eventDate, filmKindLabel } from "@/lib/format";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Divider, Empty, Pills } from "~/ui/bits";
import { Field } from "~/ui/field";
import { Grid } from "~/ui/grid";
import { Check, Search as SearchIcon } from "~/ui/icons";
import { Loaded, Page } from "~/ui/page";
import { Picture } from "~/ui/picture";
import { Go, Row, Tap, TextLink } from "~/ui/press";
import { SectionLabel, T } from "~/ui/text";
import { ArtGrid, LotCard } from "~/features/shop/cards";

const TYPES = [["", "All"], ["art", "Fine art"], ["merch", "Merch"], ["shoes", "Shoes"]] as const;
type Type = (typeof TYPES)[number][0];

export function Search() {
  const params = useLocalSearchParams<{ in?: string; q?: string }>();
  const posts = params.in === "posts";
  const [typed, setTyped] = useState(params.q ?? "");
  const [q, setQ] = useState(typed.trim());
  const [type, setType] = useState<Type>("");
  const [available, setAvailable] = useState(false);
  useEffect(() => { const id = setTimeout(() => setQ(typed.trim()), 350); return () => clearTimeout(id); }, [typed]);
  return (
    <Page title="Search" style={{ gap: 24 }}>
      <View style={{ gap: 12 }}>
        <View>
          <Field label="Search" placeholder={posts ? "Posts, people, events, stories" : "Art, artists, collections"} height={48} value={typed} onChangeText={setTyped} onSubmitEditing={() => setQ(typed.trim())}
            maxLength={60} autoFocus={!params.q} autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" style={styles.input} />
          <View pointerEvents="none" style={styles.icon}><SearchIcon size={16} color={color.muted} /></View>
        </View>
        {posts ? (
          <T size={12} tone="muted">Searching Posts. <TextLink size={12} to={q ? `/search?q=${encodeURIComponent(q)}` : "/search"}>Search products instead</TextLink></T>
        ) : (
          <Row style={{ flexWrap: "wrap", gap: 12 }}>
            <Pills label="Kind" options={TYPES} value={type} onChange={setType} />
            <Tap accessibilityRole="checkbox" accessibilityState={{ checked: available }} onPress={() => setAvailable((a) => !a)} hitSlop={10} style={styles.check}>
              <View style={[styles.box, available && { backgroundColor: color.ink, borderColor: color.ink }]}>{available && <Check size={12} color={color.paper} strokeWidth={3} />}</View>
              <T size={12} weight="semibold">Available only</T>
            </Tap>
          </Row>
        )}
      </View>
      {!q && (posts || !(type || available)) ? <T tone="muted">{posts ? "Search the photos people post, the events and the stories." : "Search the collections, artists, merch, shoes and auction lots."}</T>
        : posts ? <Posts q={q} /> : <Products q={q} type={type} available={available} />}
    </Page>
  );
}

function Products({ q, type, available }: { q: string; type: Type; available: boolean }) {
  const screen = useScreen("searchProducts", { q, type: type || undefined, available: available ? "1" : undefined });
  return (
    <Loaded screen={screen}>
      {(r) => {
        if (!r.artworks.length && !r.lots.length && !r.cities.length && !r.artists.length) return <Empty>{q ? `Nothing matches “${q}”${available || type ? " with these filters" : ""}.` : "Nothing with these filters yet."}</Empty>;
        const now = new Date();
        return (
          <View style={{ gap: 32 }}>
            {r.artists.length > 0 && <Chips title="Artists" items={r.artists.map((a) => [`/artists/${a.slug}`, a.name])} />}
            {r.cities.length > 0 && <Chips title="Collections" items={r.cities.map((c) => [`/cities/${c.slug}`, `${c.name}, ${c.state}`])} />}
            {r.artworks.length > 0 && <View style={{ gap: 12 }}><SectionLabel>Art and products</SectionLabel><ArtGrid works={r.artworks} /></View>}
            {r.lots.length > 0 && <View style={{ gap: 12 }}><SectionLabel>Auction lots</SectionLabel><Row style={styles.wrap}>{r.lots.map((l) => <LotCard key={l.id} l={l} now={now} />)}</Row></View>}
          </View>
        );
      }}
    </Loaded>
  );
}

function Posts({ q }: { q: string }) {
  const screen = useScreen("searchPosts", { q });
  return (
    <Loaded screen={screen}>
      {(r) => {
        if (!r.photos.length && !r.events.length && !r.films.length) return <Empty>Nothing in Posts matches “{q}”.</Empty>;
        return (
          <View style={{ gap: 32 }}>
            {r.photos.length > 0 && (
              <View style={{ gap: 12 }}>
                <SectionLabel>Posts</SectionLabel>
                <Grid items={r.photos} phone={3} tablet={3} gap={8} id={(p) => p.id}>
                  {(p, width) => (
                    <Go to={`/events/${p.eventSlug}/photos#${p.id}`} label={`Photo by @${p.username}${p.caption ? `: ${p.caption}` : ""}`}>
                      <Picture src={p.image} alt="" width={width} ratio={9 / 16} style={{ borderRadius: radius.sm }} />
                      <T size={12} weight="semibold" numberOfLines={1} style={{ marginTop: 4 }}>@{p.username}</T>
                      <T size={11} tone="muted" numberOfLines={1}>{p.caption || p.eventTitle}</T>
                    </Go>
                  )}
                </Grid>
              </View>
            )}
            {r.events.length > 0 && <List title="Events" items={r.events.map((e) => ({ to: `/events/${e.slug}`, title: e.title, after: ` · ${e.cityName}`, note: eventDate(e.startsAt) }))} />}
            {r.films.length > 0 && <List title="Stories" items={r.films.map((f) => ({ to: `/films/${f.slug}`, title: f.title, after: "", note: filmKindLabel[f.kind] }))} />}
          </View>
        );
      }}
    </Loaded>
  );
}

const Chips = ({ title, items }: { title: string; items: [string, string][] }) => (
  <View style={{ gap: 8 }}>
    <SectionLabel>{title}</SectionLabel>
    <Row style={{ flexWrap: "wrap", gap: 8 }}>{items.map(([to, name]) => <Go key={to} to={to} style={styles.chip}><T weight="semibold">{name}</T></Go>)}</Row>
  </View>
);

const List = ({ title, items }: { title: string; items: { to: string; title: string; after: string; note: string }[] }) => (
  <View>
    <SectionLabel style={{ marginBottom: 4 }}>{title}</SectionLabel>
    {items.map((i, n) => (
      <View key={i.to}>
        {n > 0 && <Divider />}
        <Go to={i.to} style={{ paddingVertical: 12 }}><T><T weight="bold">{i.title}</T>{i.after}</T><T size={12} tone="muted">{i.note}</T></Go>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  input: { borderRadius: radius.pill, paddingLeft: 44 },
  icon: { position: "absolute", left: 16, top: 0, bottom: 0, justifyContent: "center" },
  check: { flexDirection: "row", alignItems: "center", gap: 6 },
  box: { width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: color.muted, alignItems: "center", justifyContent: "center" },
  wrap: { flexWrap: "wrap", gap: 16, alignItems: "flex-start" },
  chip: { minHeight: 44, justifyContent: "center", borderRadius: radius.pill, backgroundColor: color.fog, paddingHorizontal: 16 },
});
