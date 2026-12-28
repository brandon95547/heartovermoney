import { StyleSheet, View } from "react-native";
import { color, radius, size } from "~/theme";
import { Tap } from "~/ui/press";
import { T } from "~/ui/text";

// Two or three ways to go on, side by side: claim it or have it shipped.
export function Choice<V extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [V, string])[]; value: V; onChange: (v: V) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", gap: 12 }}>
      {options.map(([v, name]) => (
        <Tap key={v} accessibilityRole="radio" accessibilityState={{ checked: v === value }} onPress={() => onChange(v)} style={[styles.one, v === value && styles.on]}>
          <T weight="semibold" center tone={v === value ? "paper" : "ink"}>{name}</T>
        </Tap>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  one: { flex: 1, minHeight: size.control, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, paddingHorizontal: 12 },
  on: { backgroundColor: color.ink, borderColor: color.ink },
});
