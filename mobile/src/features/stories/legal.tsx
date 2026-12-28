// The privacy policy and the terms, from the same text as the website's pages.
import { View } from "react-native";
import type { Legal } from "@/lib/legal";
import { Page } from "~/ui/page";
import { SectionLabel, T } from "~/ui/text";

export function LegalText({ text }: { text: Legal }) {
  return (
    <Page title={text.title} back="/about" style={{ gap: 24 }}>
      <T leading={1.6}>{text.intro}</T>
      {text.sections.map((s) => (
        <View key={s.title} style={{ gap: 8 }}>
          <SectionLabel>{s.title}</SectionLabel>
          {s.body.map((p) => <T key={p} leading={1.6}>{p}</T>)}
        </View>
      ))}
      <T size={12} tone="muted">Last changed {text.updated}</T>
    </Page>
  );
}
