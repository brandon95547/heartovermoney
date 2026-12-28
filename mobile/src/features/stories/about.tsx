// About: who Heart Over Money is, its artists, its collectors and how to write to it.
import { StyleSheet, View } from "react-native";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Initial } from "~/ui/bits";
import { ChevronRight } from "~/ui/icons";
import { Loaded, Page } from "~/ui/page";
import { Button, Go, Row } from "~/ui/press";
import { H, T } from "~/ui/text";

export function About() {
  const screen = useScreen("about", {});
  return (
    <Page title="About" back="/" screen={screen} style={{ gap: 32 }}>
      <Loaded screen={screen}>
        {({ intro, artists }) => (
          <>
            <View style={{ gap: 12 }}>
              <H size={24} weight="bold">Heart Over Money</H>
              {intro.map((p) => <T key={p} leading={1.6}>{p}</T>)}
              <Go to="/mission" style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                <Row style={{ gap: 4 }}><T weight="semibold" style={{ textDecorationLine: "underline" }}>Read the mission</T><ChevronRight size={16} color={color.ink} /></Row>
              </Go>
            </View>
            {artists.length > 0 && (
              <View style={{ gap: 12 }}>
                <H size={18} weight="bold">The artists</H>
                <View style={styles.list}>
                  {artists.map((a) => (
                    <Go key={a.slug} to={`/artists/${a.slug}`} style={styles.artist}>
                      <Row style={{ gap: 12 }}>
                        <Initial name={a.name} size={40} />
                        <View style={{ flex: 1 }}><T weight="semibold">{a.name}</T>{!!a.bio && <T size={12} tone="muted" numberOfLines={1}>{a.bio}</T>}</View>
                        <ChevronRight size={16} color={color.muted} />
                      </Row>
                    </Go>
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </Loaded>
      <View style={styles.collectors}>
        <H size={18} weight="bold">Collectors</H>
        <T leading={1.6}>VIP members can buy every limited piece, before and during each event. The 700 Club, with 700 seats, gets early access to every city drop, documentary previews and first access to artist proofs.</T>
        <Button look="black" to="/membership">Membership</Button>
      </View>
      <View style={{ gap: 12 }}>
        <H size={18} weight="bold">Get in touch</H>
        <T leading={1.6}>Churches, musicians, artists and partners who want to be part of a city campaign: we'd love to hear from you.</T>
        <Button look="outline" to="/contact">Contact us</Button>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { borderTopWidth: 1, borderColor: color.line },
  artist: { paddingVertical: 12, borderBottomWidth: 1, borderColor: color.line },
  collectors: { backgroundColor: color.fog, borderRadius: radius.md, padding: 20, gap: 12 },
});
