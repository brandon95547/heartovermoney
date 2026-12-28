// The app's own camera, full screen: flash, front or back, and the shutter.
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { Linking, Modal, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color } from "~/theme";
import { SwitchCamera, X, Zap, ZapOff } from "~/ui/icons";
import { Button, IconButton, Row, Tap } from "~/ui/press";
import { T } from "~/ui/text";

export function CameraSheet({ open, onClose, onPhoto }: { open: boolean; onClose: () => void; onPhoto: (uri: string) => void }) {
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} supportedOrientations={["portrait", "landscape"]} statusBarTranslucent>
      {open && <Finder onClose={onClose} onPhoto={onPhoto} />}
    </Modal>
  );
}

function Finder({ onClose, onPhoto }: { onClose: () => void; onPhoto: (uri: string) => void }) {
  const edge = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, ask] = useCameraPermissions();
  const [flash, setFlash] = useState(false);
  const [front, setFront] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState("");
  const shoot = async () => {
    setReady(false);
    try {
      const picture = await camera.current?.takePictureAsync({ quality: 0.9 });
      if (picture) return onPhoto(picture.uri);
      setFailed("That photo didn't take. Try again.");
    } catch { setFailed("That photo didn't take. Try again."); }
    setReady(true);
  };
  return (
    <View style={styles.finder}>
      {permission?.granted ? (
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={front ? "front" : "back"} flash={flash ? "on" : "off"}
          onCameraReady={() => setReady(true)} onMountError={() => setFailed("The camera didn't start. You can choose a photo from your library instead.")} />
      ) : permission && (
        <View style={styles.ask}>
          <T size={16} tone="paper" center>To take a photo here, let Heart Over Money use your camera.</T>
          <Button look="white" onPress={() => void (permission.canAskAgain ? ask() : Linking.openSettings())}>{permission.canAskAgain ? "Continue" : "Open Settings"}</Button>
        </View>
      )}
      <Row style={[styles.top, { top: edge.top + 8, left: edge.left + 16, right: edge.right + 16 }]}>
        <IconButton label="Close the camera" onPress={onClose} style={styles.round}><X size={24} color={color.paper} /></IconButton>
        {permission?.granted && <IconButton label={flash ? "Turn the flash off" : "Turn the flash on"} onPress={() => setFlash(!flash)} style={styles.round}>{flash ? <Zap size={22} color={color.paper} fill={color.paper} /> : <ZapOff size={22} color={color.paper} />}</IconButton>}
      </Row>
      {permission?.granted && (
        <View style={[styles.bottom, { bottom: edge.bottom + 24 }]}>
          {!!failed && <T tone="paper" center accessibilityLiveRegion="polite" style={styles.failed}>{failed}</T>}
          <Row style={{ gap: 40 }}>
            <View style={{ width: 44 }} />
            <Tap accessibilityLabel="Take the photo" disabled={!ready} onPress={() => void shoot()} style={[styles.shutter, !ready && { opacity: 0.5 }]}><View style={styles.button} /></Tap>
            <IconButton label={front ? "Use the back camera" : "Use the front camera"} onPress={() => setFront(!front)} style={styles.round}><SwitchCamera size={22} color={color.paper} /></IconButton>
          </Row>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  finder: { flex: 1, backgroundColor: color.ink },
  ask: { flex: 1, alignItems: "center", justifyContent: "center", gap: 20, padding: 32 },
  top: { position: "absolute", justifyContent: "space-between" },
  round: { backgroundColor: color.onDark },
  bottom: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: 16 },
  failed: { backgroundColor: color.onDark, padding: 12, marginHorizontal: 24 },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: color.paper, alignItems: "center", justifyContent: "center" },
  button: { width: 60, height: 60, borderRadius: 30, backgroundColor: color.paper },
});
