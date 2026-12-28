// Food and drink at the event: ordered here, paid for, and picked up from each vendor.
import { useState } from "react";
import { View } from "react-native";
import { money } from "@/lib/format";
import type { ScreenData } from "@/lib/app-api/screens";
import { useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { Divider, Empty } from "~/ui/bits";
import { Loaded, Page } from "~/ui/page";
import { Button, Row } from "~/ui/press";
import { Stepper } from "~/ui/stepper";
import { H, Notice, T } from "~/ui/text";

const MOST = 20;

export function Food({ slug }: { slug: string }) {
  const screen = useScreen("menu", { slug });
  return (
    <Page title="Food + Drink" back={`/events/${slug}`} screen={screen} style={{ gap: 24 }}>
      <Loaded screen={screen}>{(data) => <Order slug={slug} data={data} />}</Loaded>
    </Page>
  );
}

function Order({ slug, data: { event, cityName, items } }: { slug: string; data: ScreenData<"menu"> }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const { state, pending, failure, submit } = useForm("orderFood", { onDone: ({ goto }) => { if (goto && !goto.startsWith("/signin")) setQty({}); } });
  const total = items.reduce((t, i) => t + i.priceCents * (qty[i.id] ?? 0), 0);
  const vendors = [...new Set(items.map((i) => i.vendor))];
  return (
    <>
      <T tone="muted">{event.title} · {cityName}</T>
      {!items.length && <Empty>The menu isn&apos;t up yet. Check back closer to the event.</Empty>}
      {vendors.map((vendor) => (
        <View key={vendor}>
          <H size={11} weight="bold" caps>{vendor}</H>
          {items.filter((i) => i.vendor === vendor).map((i, n) => (
            <View key={i.id}>
              {n > 0 && <Divider />}
              <Row style={{ minHeight: 64, gap: 12 }}>
                <View style={{ flex: 1 }}><T weight="semibold">{i.name}</T><T size={12} tone="muted">{money(i.priceCents, { cents: true })} · {i.category}</T></View>
                <Stepper name={i.name} value={qty[i.id] ?? 0} max={MOST} disabled={pending} onChange={(v) => setQty((q) => ({ ...q, [i.id]: v }))} />
              </Row>
            </View>
          ))}
        </View>
      ))}
      {items.length > 0 && (
        <View style={{ gap: 12 }}>
          <Notice>{failure ?? state?.error}</Notice>
          <Button look="black" disabled={pending || !total} onPress={() => void submit({ slug, ...Object.fromEntries(items.map((i) => [`qty:${i.id}`, String(qty[i.id] ?? 0)])) })}>
            {pending ? "One moment…" : total ? `Continue to pay · ${money(total, { cents: true })}` : "Choose items"}
          </Button>
          <T size={12} tone="muted" center>Pick up from each vendor.</T>
        </View>
      )}
    </>
  );
}
