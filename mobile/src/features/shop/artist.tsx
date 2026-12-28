// An artist: who they are, Follow, and their pieces across the cities.
import { View } from "react-native";
import { useUser } from "~/lib/me";
import { signInFor } from "~/lib/navigate";
import { useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { Empty, Initial } from "~/ui/bits";
import { Loaded, Page } from "~/ui/page";
import { Button, Row } from "~/ui/press";
import { H, Notice, SectionLabel, T } from "~/ui/text";
import { ArtGrid } from "~/features/shop/cards";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function Artist({ slug }: { slug: string }) {
  const screen = useScreen("artist", { slug });
  return (
    <Page title="Artist" back="/" screen={screen} style={{ gap: 24 }}>
      <Loaded screen={screen}>
        {({ artist, works }) => (
          <>
            <Row style={{ gap: 16 }}>
              <Initial name={artist.name} size={64} />
              <View style={{ flex: 1 }}>
                <H size={20} weight="bold">{artist.name}</H>
                <T size={12} tone="muted">{count(artist.followers, "follower")} · {count(works.length, "piece")}</T>
              </View>
            </Row>
            {!!artist.bio && <T leading={1.6}>{artist.bio}</T>}
            <Follow slug={artist.slug} following={!!artist.following} />
            <View style={{ gap: 12 }}>
              <SectionLabel>Works</SectionLabel>
              {works.length ? <ArtGrid works={works} /> : <Empty>New works from {artist.name} are on the way.</Empty>}
            </View>
          </>
        )}
      </Loaded>
    </Page>
  );
}

function Follow({ slug, following }: { slug: string; following: boolean }) {
  const { submit, pending, failure } = useForm("toggleFollow");
  if (!useUser()) return <Button look="black" to={signInFor(`/artists/${slug}`)}>Sign in to follow</Button>;
  return (
    <View style={{ gap: 8 }}>
      <Button look={following ? "outline" : "black"} disabled={pending} onPress={() => submit({ slug })}>{following ? "Following" : "Follow"}</Button>
      <Notice>{failure}</Notice>
    </View>
  );
}
