// Vault: the pieces this person owns, each with its number in the edition.
import { View } from "react-native";
import { useScreen } from "~/lib/use-screen";
import { Empty } from "~/ui/bits";
import { Grid } from "~/ui/grid";
import { Loaded } from "~/ui/page";
import { Picture } from "~/ui/picture";
import { Button, Go } from "~/ui/press";
import { T } from "~/ui/text";
import { MemberPage } from "~/features/account/member";

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
const STANDING: Record<string, string> = { void: "Void", damaged: "Damaged" };

export function Vault() {
  const screen = useScreen("vault", {});
  return (
    <MemberPage title="Vault" back="/profile" screen={screen} style={{ gap: 20 }}>
      <Loaded screen={screen}>
        {(pieces) => (pieces.length ? (
          <>
            <T tone="muted">{many(pieces.length, "piece", "pieces")} from {many(new Set(pieces.map((p) => p.cityName)).size, "city", "cities")}</T>
            <Grid items={pieces} phone={2} tablet={3} gap={16} id={(p) => p.code}>
              {(p, width) => (
                <Go to={`/certificates/${encodeURIComponent(p.code)}`} label={`${p.title}, number ${p.number} of ${p.editionSize}, ${p.cityName}`}>
                  <Picture src={p.images[0]} alt="" width={width} />
                  <T weight="semibold" numberOfLines={1} style={{ marginTop: 8 }}>{p.title}</T>
                  <T size={12} tone="muted">No. {p.number} of {p.editionSize} · {p.cityName}</T>
                  {STANDING[p.status] && <T size={12} tone="alert" weight="semibold">{STANDING[p.status]}</T>}
                </Go>
              )}
            </Grid>
          </>
        ) : (
          <View style={{ gap: 16 }}>
            <Empty>Pieces you collect appear here, each with its certificate of authenticity.</Empty>
            <Button look="outline" to="/">See the collections</Button>
          </View>
        ))}
      </Loaded>
    </MemberPage>
  );
}
