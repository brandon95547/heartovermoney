// "…" on someone else's photo or conversation: report it, or block the person.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { REPORT_REASONS } from "@/lib/report-reasons";
import { useDo } from "~/lib/use-action";
import { color, type Color } from "~/theme";
import { Ellipsis } from "~/ui/icons";
import { Button, IconButton, Row, Tap } from "~/ui/press";
import { Sheet } from "~/ui/sheet";
import { Notice, T } from "~/ui/text";

export function SafetyMenu({ username, photoId, tone = "ink", onBlocked }: { username: string; photoId?: string; tone?: Color; onBlocked?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label={`Report or block @${username}`} onPress={() => setOpen(true)}><Ellipsis size={24} color={color[tone]} strokeWidth={1.5} /></IconButton>
      <Sheet open={open} title={photoId ? "Report this photo" : `Report @${username}'s messages`} onClose={() => setOpen(false)}>
        {open && <Choices username={username} photoId={photoId} close={() => setOpen(false)} onBlocked={onBlocked} />}
      </Sheet>
    </>
  );
}

function Choices({ username, photoId, close, onBlocked }: { username: string; photoId?: string; close: () => void; onBlocked?: () => void }) {
  const [reason, setReason] = useState<string>();
  const [missing, setMissing] = useState(false);
  const photo = useDo("reportPhoto"), person = useDo("reportPerson");
  const block = useDo("blockPerson", { onDone: ({ result, goto }) => { if (result?.error || goto) return; close(); onBlocked?.(); } });
  const report = photoId ? photo : person;
  const pending = report.pending || block.pending;
  if (report.state?.ok) return <><Notice good>{report.state.ok}</Notice><Button look="black" onPress={close}>Done</Button></>;
  const send = () => {
    if (!reason) return setMissing(true);
    void (photoId ? photo.act(photoId, reason) : person.act(username, reason));
  };
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Reason">
        {Object.entries(REPORT_REASONS).map(([value, label]) => (
          <Tap key={value} accessibilityRole="radio" accessibilityState={{ checked: reason === value }} onPress={() => { setReason(value); setMissing(false); }}>
            <Row style={styles.reason}>
              <View style={[styles.radio, reason === value && styles.on]} />
              <T style={{ flex: 1 }}>{label}</T>
            </Row>
          </Tap>
        ))}
      </View>
      <Notice>{missing ? "Choose a reason first." : report.failure ?? report.state?.error ?? block.failure ?? block.state?.error}</Notice>
      <Button look="black" disabled={pending} onPress={send}>Send report</Button>
      <Button look="outline" disabled={pending} onPress={() => void block.act(username)}>{`Block @${username}`}</Button>
    </>
  );
}

const styles = StyleSheet.create({
  reason: { minHeight: 44, gap: 12 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: color.muted },
  on: { borderWidth: 6, borderColor: color.ink },
});
