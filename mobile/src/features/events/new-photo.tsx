// Post a photo to the event's wall: from the app's camera or the phone's library.
import { Redirect } from "expo-router";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { MAX_HASHTAGS } from "@/lib/hashtags";
import type { Photo } from "~/lib/api";
import { CameraSheet } from "~/features/events/camera";
import { useMe } from "~/lib/me";
import { signInFor } from "~/lib/navigate";
import { useForm } from "~/lib/use-action";
import { color, radius } from "~/theme";
import { Field } from "~/ui/field";
import { Camera, Images } from "~/ui/icons";
import { Page } from "~/ui/page";
import { Button } from "~/ui/press";
import { Notice, T } from "~/ui/text";

const LONGEST = 1600;

// Straight from a phone a photo is many megabytes, and carries where it was taken. A screen-size
// copy uploads fast on an event's signal, and leaves that behind.
async function ready(uri: string): Promise<Photo> {
  const full = await ImageManipulator.manipulate(uri).renderAsync();
  const smaller = full.width >= full.height ? { width: Math.min(LONGEST, full.width) } : { height: Math.min(LONGEST, full.height) };
  const image = await ImageManipulator.manipulate(full).resize(smaller).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  return { uri: saved.uri };
}

export function NewPhoto({ slug }: { slug: string }) {
  const me = useMe();
  const [photo, setPhoto] = useState<Photo>();
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [camera, setCamera] = useState(false);
  const [problem, setProblem] = useState("");
  const { state, pending, failure, submit } = useForm("postPhoto");
  if (me && !me.user) return <Redirect href={signInFor(`/events/${slug}/photos/new`) as "/signin"} />;

  const show = async (uri: string) => {
    setCamera(false);
    setProblem("");
    try { setPhoto(await ready(uri)); } catch { setProblem("That photo couldn't be opened. Try another."); }
  };
  const choose = async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] });
      if (!picked.canceled) await show(picked.assets[0].uri);
    } catch { setProblem("Your photos didn't open. Try again."); }
  };
  return (
    <Page title="Post a photo" back={`/events/${slug}/photos`} style={{ gap: 16 }}>
      <View style={styles.box}>
        {photo ? <Image source={{ uri: photo.uri }} accessibilityLabel="Your photo" style={StyleSheet.absoluteFill} resizeMode="cover" /> : (
          <>
            <Button look="black" icon={<Camera size={18} color={color.paper} />} onPress={() => setCamera(true)} style={styles.way}>Take a photo</Button>
            <Button look="outline" icon={<Images size={18} color={color.ink} />} onPress={() => void choose()} style={styles.way}>Choose from library</Button>
          </>
        )}
      </View>
      {photo && <Button look="quiet" disabled={pending} onPress={() => setPhoto(undefined)}>Use another photo</Button>}
      <Field label="Say something about it" value={caption} onChangeText={setCaption} maxLength={200} />
      <Field label="#hashtags, e.g. #healing #love" value={hashtags} onChangeText={setHashtags} maxLength={200} autoCapitalize="none" autoCorrect={false}
        hint={`Up to ${MAX_HASHTAGS}. The event's own tag is added for you.`} />
      <Notice>{problem || failure || state?.error}</Notice>
      <Button look="black" disabled={!photo || pending} onPress={() => void submit({ slug, photo, caption, hashtags })}>{pending ? "Posting…" : "Post to the photo wall"}</Button>
      {!photo && <T size={12} tone="muted" center>Take or choose a photo first.</T>}
      <CameraSheet open={camera} onClose={() => setCamera(false)} onPhoto={(uri) => void show(uri)} />
    </Page>
  );
}

const styles = StyleSheet.create({
  box: { width: "100%", maxWidth: 440, alignSelf: "center", aspectRatio: 4 / 5, borderRadius: radius.md, backgroundColor: color.fog, overflow: "hidden", alignItems: "center", justifyContent: "center", gap: 12 },
  way: { minWidth: 220 },
});
