// The photo wall, full screen like short-video apps: one photo at a time, swiped up and down,
// kept fresh while open. Heart, downvote, share and download beside each photo. "Post a photo"
// is Heart Over Money's own way in, so guests post here instead of on Instagram.
import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { eventHashtag } from "@/lib/hashtags";
import type { ScreenData } from "@/lib/app-api/screens";
import { useUser } from "~/lib/me";
import { goBack } from "~/lib/navigate";
import { sharePage, sharePicture } from "~/lib/share";
import { useDo } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Camera, ChevronLeft, Download, Forward, Heart, ThumbsDown, Trash2 } from "~/ui/icons";
import { Logo } from "~/ui/logo";
import { Problem } from "~/ui/page";
import { Picture, useColumn } from "~/ui/picture";
import { Go, IconButton, Row, Tap } from "~/ui/press";
import { SafetyMenu } from "~/ui/safety-menu";
import { Spinner } from "~/ui/bits";
import { T } from "~/ui/text";

type Photo = ScreenData<"photos">[number];

export function PhotoWall({ slug, at }: { slug: string; at?: string }) {
  const screen = useScreen("photos", { slug }, { every: 8 });
  const { top } = useSafeAreaInsets();
  const { width } = useColumn();
  const [height, setHeight] = useState(0);
  const photos = screen.data;
  // Where it opens: the photo in the link, once, however the list changes afterwards.
  const [first, setFirst] = useState<number>();
  if (first === undefined && photos) setFirst(Math.max(0, photos.findIndex((p) => p.id === at)));

  return (
    <View style={styles.wall} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <StatusBar style="light" />
      {photos?.length && height > 0 && first !== undefined ? (
        <FlatList key={`${width}x${height}`} data={photos} keyExtractor={(p) => p.id} style={{ width }} extraData={height}
          renderItem={({ item }) => <WallPhoto photo={item} slug={slug} width={width} height={height} top={top} />}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })} initialScrollIndex={Math.min(first, photos.length - 1)}
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          pagingEnabled showsVerticalScrollIndicator={false} windowSize={3} initialNumToRender={1} maxToRenderPerBatch={2} />
      ) : (
        <View style={styles.middle}>
          {photos ? <T tone="paper" center>No photos yet. Be the first to post one.</T> : screen.error ? <Problem title="The photos didn't load" text={screen.error.message} action="Try again" onPress={() => void screen.refresh()} dark /> : <Spinner tone="paper" />}
        </View>
      )}
      <View pointerEvents="box-none" style={[styles.bar, { top, width }]}>
        <IconButton label="Back to the event" onPress={() => goBack(`/events/${slug}`)} style={{ backgroundColor: color.onDark }}><ChevronLeft size={28} color={color.paper} strokeWidth={1.75} /></IconButton>
        <Go to={`/events/${slug}/photos/new`} hitSlop={4} style={styles.post}><Camera size={16} color={color.ink} strokeWidth={2} /><T size={12} weight="bold">Post a photo</T></Go>
      </View>
    </View>
  );
}

function WallPhoto({ photo: p, slug, width, height, top }: { photo: Photo; slug: string; width: number; height: number; top: number }) {
  const user = useUser();
  const own = p.userId === user?.id;
  const tags = [...new Set([...p.hashtags, eventHashtag(p.cityName, p.eventStartsAt)])];
  // What was just tapped shows at once, until the wall itself says the same.
  const [liked, setLiked] = useState<boolean | null>(null);
  const [downvoted, setDownvoted] = useState<boolean | null>(null);
  const like = useDo("toggleLike"), downvote = useDo("toggleDownvote");
  const isLiked = liked ?? p.liked, isDown = downvoted ?? p.downvoted;
  const likes = p.likes + (isLiked === p.liked ? 0 : isLiked ? 1 : -1);
  const failure = like.failure ?? downvote.failure;
  return (
    <View style={{ width, height }}>
      <Picture src={p.image} alt={p.caption || `Photo by @${p.username}`} width={width} height={height} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade]} />
      <Row pointerEvents="none" style={[styles.tags, { top: top + 64 }]}>
        <View style={styles.mark}><Logo size={26} reversed /></View>
        <T size={18} tone="paper" leading={1.3} style={{ flex: 1 }}>{tags.map((t) => `#${t}`).join(" ")}</T>
      </Row>
      <View style={[styles.actions, { top: top + 128 }]}>
        <Tap accessibilityLabel={isLiked ? "Unlike" : "Like"} accessibilityValue={{ text: `${likes} likes` }} accessibilityState={{ selected: isLiked }} style={styles.action}
          onPress={() => { setLiked(!isLiked); void like.act(p.id, slug).then(() => setLiked(null)); }}>
          <Heart size={32} color={color.paper} fill={isLiked ? color.paper : "none"} strokeWidth={1.5} />
          <T size={12} weight="semibold" tone="paper">{likes}</T>
        </Tap>
        {!own && (
          <IconButton label={isDown ? "Take back your downvote" : "Downvote"} accessibilityState={{ selected: isDown }}
            onPress={() => { setDownvoted(!isDown); void downvote.act(p.id, slug).then(() => setDownvoted(null)); }}>
            <ThumbsDown size={28} color={color.paper} fill={isDown ? color.paper : "none"} strokeWidth={1.5} />
          </IconButton>
        )}
        <IconButton label="Share" onPress={() => void sharePage(`/events/${slug}/photos#${p.id}`, `@${p.username} at ${p.eventTitle}`)}><Forward size={28} color={color.paper} strokeWidth={1.5} /></IconButton>
        <IconButton label="Save the photo" onPress={() => void sharePicture(p.image)}><Download size={24} color={color.paper} strokeWidth={1.75} /></IconButton>
        {user && !own && <SafetyMenu username={p.username} photoId={p.id} tone="paper" />}
        {user?.role === "admin" && <Remove id={p.id} slug={slug} />}
      </View>
      <View pointerEvents="none" style={styles.caption}>
        {failure && <T tone="paper" weight="semibold" accessibilityLiveRegion="polite">{failure}</T>}
        <T size={18} weight="bold" tone="paper">@{p.username}</T>
        {!!p.caption && <T size={18} tone="paper" leading={1.35}>{p.caption}</T>}
      </View>
    </View>
  );
}

// For staff: the second tap removes it.
function Remove({ id, slug }: { id: string; slug: string }) {
  const [sure, setSure] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { act, pending } = useDo("removePhoto");
  const tap = () => {
    clearTimeout(timer.current);
    if (sure) return void act(id, slug);
    setSure(true);
    timer.current = setTimeout(() => setSure(false), 4000);
  };
  return (
    <Row>
      <IconButton label={sure ? "Tap again to remove this photo" : "Remove this photo"} disabled={pending} onPress={tap} style={sure && { backgroundColor: color.alert }}><Trash2 size={24} color={color.paper} strokeWidth={1.75} /></IconButton>
      {sure && <T size={12} weight="bold" tone="paper"> Tap again to remove</T>}
    </Row>
  );
}

const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: color.ink, alignItems: "center" },
  middle: { flex: 1, justifyContent: "center", padding: 32 },
  bar: { position: "absolute", flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 },
  post: { flexDirection: "row", alignItems: "center", gap: 8, height: 40, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: color.paper },
  shade: { experimental_backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0) 40%, rgba(0,0,0,0.65))" },
  tags: { position: "absolute", left: 16, right: 16, gap: 12 },
  mark: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: "rgba(255,255,255,0.7)", backgroundColor: color.ink, alignItems: "center", justifyContent: "center" },
  actions: { position: "absolute", left: 16, gap: 14, alignItems: "flex-start" },
  action: { width: 44, alignItems: "center" },
  caption: { position: "absolute", left: 16, right: 16, bottom: 20, gap: 2 },
});
