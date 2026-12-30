import { StyleSheet, View } from "react-native";
import { color } from "~/theme";
import { Check as Tick } from "~/ui/icons";
import { Tap } from "~/ui/press";
import { T } from "~/ui/text";

// A box to tick, its words part of the target.
export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <Tap accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => onChange(!checked)} hitSlop={10} style={styles.row}>
      <View style={[styles.box, checked && styles.on]}>{checked && <Tick size={12} color={color.paper} strokeWidth={3} />}</View>
      <T size={12} weight="semibold" style={{ flexShrink: 1 }}>{label}</T>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  box: { width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: color.muted, alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: color.ink, borderColor: color.ink },
});
