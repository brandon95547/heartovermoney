// Art detail: photos, stock, price, artist, Add to cart, and what makes it collectible.
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { kindLabel, money } from "@/lib/format";
import { vipNote } from "@/lib/membership";
import { useMe, useUser } from "~/lib/me";
import { useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { color, radius, size } from "~/theme";
import { Chip, Divider } from "~/ui/bits";
import { Gallery } from "~/ui/gallery";
import { Loaded, Page } from "~/ui/page";
import { useColumn } from "~/ui/picture";
import { Button, Go, TextLink } from "~/ui/press";
import { Notice, T } from "~/ui/text";

const RELEASE = { month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" } as const;

export function Art({ slug }: { slug: string }) {
  const screen = useScreen("art", { slug });
  const { width } = useColumn(), { height } = useWindowDimensions();
  return (
    <Page title="Art" back="/" screen={screen} padded={false}>
      <Loaded screen={screen}>
        {({ art: a, film }) => {
          const unreleased = !!a.releasesAt && a.releasesAt > new Date();
          const left = a.editionSize - a.sold;
          const soldOut = left <= 0;
          return (
            <>
              <Gallery images={a.images} alt={a.title} height={Math.max(180, Math.min(width, 440, height - 260))} />
              <View style={styles.body}>
                <View>
                  <T size={12} weight="semibold" caps={0.05}>{soldOut ? "Sold out" : unreleased ? "Coming soon" : "In stock"}</T>
                  {unreleased && !soldOut && (
                    <Chip tint={color.vipTint} tone="vip" style={{ marginTop: 4 }}>Releases {a.releasesAt!.toLocaleString("en-US", RELEASE)} · VIP members can buy it now</Chip>
                  )}
                  <T size={30} weight="semibold" leading={1.2} style={{ marginTop: 4 }}>{money(a.priceCents, { cents: true })}</T>
                  <T size={18} weight="semibold" accessibilityRole="header" style={{ marginTop: 8 }}>{a.title}</T>
                  <T>by <TextLink to={`/artists/${a.artistSlug}`}>{a.artistName}</TextLink></T>
                </View>
                <AddToCart slug={a.slug} soldOut={soldOut} art={a} />
                <View style={styles.facts}>
                  <Fact name="Edition">{`${a.editionSize} pieces`}</Fact>
                  <Fact name="Available">{soldOut ? "None, never reprinted" : `${left} of ${a.editionSize}`}</Fact>
                  <Fact name="Collection" to={`/cities/${a.citySlug}`}>{`${a.cityName}, ${a.cityState}`}</Fact>
                  <Fact name="Type">{kindLabel[a.kind]}</Fact>
                </View>
                <T leading={1.6}>{a.description}</T>
                <View style={styles.box}>
                  <T weight="semibold">Certificate of authenticity</T>
                  <T tone="muted" leading={1.6}>Numbered, with the title, edition number, city, date, artist, the collection’s story and song, and a QR code to the {a.cityName} story.</T>
                </View>
                {film && (
                  <Go to={`/films/${film.slug}`} label={`Watch ${film.title}`} style={styles.film}>
                    <View style={{ flex: 1 }}>
                      <T size={12} tone="muted">The {a.cityName} {film.kind === "music_video" ? "music video" : "film"}</T>
                      <T weight="bold">{film.title}</T>
                    </View>
                    <T weight="semibold" style={{ textDecorationLine: "underline" }}>Watch</T>
                  </Go>
                )}
                <View style={{ gap: 4 }}>
                  <Divider style={{ marginBottom: 12 }} />
                  <T size={12} tone="muted">Located in: {a.cityName}, {a.cityState}, United States</T>
                  <T size={12} tone="muted">Pickup: claim it at the door of the next event, at no cost.</T>
                  <T size={12} tone="muted">Shipping: or have it shipped; you give the address at checkout.</T>
                </View>
              </View>
            </>
          );
        }}
      </Loaded>
    </Page>
  );
}

// For everyone: signing in (and, for art, a membership) is only needed at checkout.
function AddToCart({ slug, soldOut, art }: { slug: string; soldOut: boolean; art: Parameters<typeof vipNote>[0] }) {
  const { state, pending, failure, submit } = useForm("addToCart");
  const isVip = !!useUser()?.isVip;
  const inCart = useMe()?.cartCount ?? 0;
  const note = soldOut ? undefined : vipNote(art, isVip);
  return (
    <View style={{ gap: 8 }}>
      <Button disabled={soldOut || pending} onPress={() => submit({ slug })} style={{ width: 176 }}>{soldOut ? "Sold out" : pending ? "Adding…" : "Add to cart"}</Button>
      {note && <T tone="muted">{note} <TextLink to={`/membership?next=${encodeURIComponent(`/art/${slug}`)}`}>See memberships</TextLink></T>}
      <Notice good>{state?.ok}</Notice>
      {!!state?.ok && inCart > 0 && <T><TextLink to="/cart">See your cart</TextLink></T>}
      <Notice>{failure ?? state?.error}</Notice>
    </View>
  );
}

const Fact = ({ name, to, children }: { name: string; to?: string; children: string }) => (
  <View style={{ width: "50%", paddingRight: 12 }}>
    <T size={12} tone="muted">{name}</T>
    {to ? <TextLink to={to}>{children}</TextLink> : <T weight="semibold">{children}</T>}
  </View>
);

const styles = StyleSheet.create({
  body: { padding: size.gutter, gap: 20 },
  facts: { flexDirection: "row", flexWrap: "wrap", rowGap: 12 },
  box: { backgroundColor: color.fog, borderRadius: radius.md, padding: 16, gap: 2 },
  film: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: 16 },
});
