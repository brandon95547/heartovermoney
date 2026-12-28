// − and +, 32 px circles as on the website, each in a 44 px place to tap.
import { StyleSheet, View } from "react-native";
import { color } from "~/theme";
import { Minus, Plus } from "~/ui/icons";
import { IconButton, Row } from "~/ui/press";
import { T } from "~/ui/text";

export function Stepper({ name, value, onChange, min = 0, max = Infinity, disabled = false }: {
  name: string; value: number; onChange: (v: number) => void; min?: number; max?: number; disabled?: boolean;
}) {
  const fewer = disabled || value <= min, more = disabled || value >= max;
  return (
    <Row>
      <IconButton label={`One fewer ${name}`} disabled={fewer} onPress={() => onChange(value - 1)} hitSlop={0}><View style={[styles.step, fewer && styles.off]}><Minus size={16} color={color.ink} /></View></IconButton>
      <T weight="semibold" center accessibilityLabel={`Quantity ${value}`} style={{ minWidth: 20 }}>{value}</T>
      <IconButton label={`One more ${name}`} disabled={more} onPress={() => onChange(value + 1)} hitSlop={0}><View style={[styles.step, more && styles.off]}><Plus size={16} color={color.ink} /></View></IconButton>
    </Row>
  );
}

const styles = StyleSheet.create({
  step: { width: 32, height: 32, borderRadius: 16, backgroundColor: color.fog, alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.4 },
});
