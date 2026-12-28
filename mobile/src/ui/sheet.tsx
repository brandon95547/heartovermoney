// A sheet that comes up from the bottom, for a short choice. A tap outside, Close or the phone's
// own back gesture puts it away, and so does going to another screen (a notification's tap).
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCloseOnMove } from "~/lib/use-close-on-move";
import { color, size } from "~/theme";
import { X } from "~/ui/icons";
import { IconButton, Row } from "~/ui/press";
import { H } from "~/ui/text";

export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  useCloseOnMove(open, onClose);
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} supportedOrientations={["portrait", "landscape"]} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable accessible={false} style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim }]} onPress={onClose} />
        <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: bottom + 16 }]}>
          <Row style={styles.head}>
            <H size={16} weight="bold" style={{ flex: 1 }}>{title}</H>
            <IconButton label="Close" onPress={onClose} style={{ marginRight: -10 }}><X size={22} color={color.ink} strokeWidth={1.75} /></IconButton>
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }} style={{ flexGrow: 0 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
  sheet: { width: "100%", maxWidth: size.column, maxHeight: "85%", backgroundColor: color.paper, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: size.gutter, paddingTop: 8 },
  head: { minHeight: 48 },
});
