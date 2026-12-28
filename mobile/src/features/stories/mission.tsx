// The mission: how a city's campaign works, and what the art has to do with it.
import { StyleSheet, View } from "react-native";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Loaded, Page } from "~/ui/page";
import { Logo } from "~/ui/logo";
import { Button, Row } from "~/ui/press";
import { H, T } from "~/ui/text";

const STEPS = [
  "Announce the next city.",
  "Recruit local churches, volunteers, musicians and community partners.",
  "Enter the city and document the journey.",
  "Pray with people, share the Good News and serve the community.",
  "Perform and record music in public, and film the music video.",
  "Tell the stories of the people we met.",
  "Reveal the artwork inspired by the trip, and open the numbered collection.",
  "Sell until the edition is gone, and reveal where the movement goes next.",
];

export function Mission() {
  const screen = useScreen("mission", {});
  return (
    <Page title="The mission" back="/" screen={screen} style={{ gap: 32 }}>
      <View style={{ alignItems: "center", gap: 16 }}>
        <Logo size={80} />
        <T size={12} weight="bold" caps={0.2} center leading={1.7}>One city · One mission · One testimony · One limited art collection</T>
      </View>
      <View style={{ gap: 12 }}>
        <H size={24} weight="bold">Art from the mission</H>
        <Loaded screen={screen}>{({ intro }) => intro.map((p) => <T key={p} leading={1.6}>{p}</T>)}</Loaded>
        <T weight="bold">Each purchase helps send the next outreach.</T>
      </View>
      <View style={{ gap: 16 }}>
        <H size={18} weight="bold">How a city campaign works</H>
        {STEPS.map((step, i) => (
          <Row key={step} style={{ gap: 12, alignItems: "flex-start" }}>
            <View style={styles.number}><T size={12} weight="bold" tone="paper">{i + 1}</T></View>
            <T leading={1.6} style={{ flex: 1, paddingTop: 2 }}>{step}</T>
          </Row>
        ))}
      </View>
      <View style={styles.heart}>
        <H weight="bold" size={16}>The heartbeat of the movement</H>
        <T leading={1.6}>Sharing the love of Christ comes first. Teams spend time praying with people, listening, helping communities and supporting the churches already there. Public worship events are free.</T>
        <T leading={1.6}>Commerce happens around the movement, never as the price of taking part. Something meaningful happened here; we documented it through art. If the story means something to you, you can own one of the limited pieces connected to it.</T>
      </View>
      <View style={{ gap: 12 }}>
        <H size={18} weight="bold">With the local church</H>
        <T leading={1.6}>We don't replace local churches; we amplify them. Before each trip we partner with local ministries for volunteers, prayer teams, musicians and follow-up, so the people we meet have somewhere to keep growing after the touring team leaves.</T>
      </View>
      <View style={{ gap: 12 }}>
        <Button look="black" to="/films">Watch the films</Button>
        <Button look="outline" to="/">See the collections</Button>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  number: { width: 28, height: 28, borderRadius: 14, backgroundColor: color.ink, alignItems: "center", justifyContent: "center" },
  heart: { backgroundColor: color.fog, borderRadius: radius.md, padding: 20, gap: 12 },
});
