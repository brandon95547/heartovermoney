// The phone's own share sheet: a page's address on the website, or a picture's file, which the
// sheet can save to the person's photos.
import { Directory, File, Paths } from "expo-file-system";
import { Alert, Share } from "react-native";
import { siteUrl } from "~/lib/config";

export async function sharePage(path: string, title: string): Promise<void> {
  try { await Share.share({ url: siteUrl(path), title }, { subject: title }); } catch { Alert.alert("Sharing didn't open", "Please try again."); }
}

export async function sharePicture(src: string): Promise<void> {
  try {
    const folder = new Directory(Paths.cache, "shared");
    if (!folder.exists) folder.create();
    const file = await File.downloadFileAsync(siteUrl(src), folder, { idempotent: true });
    await Share.share({ url: file.uri });
  } catch { Alert.alert("That photo didn't download", "Check your connection and try again."); }
}
