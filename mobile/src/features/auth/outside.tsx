// Going on with Google or Apple. Google's sign-in runs on the website, in the phone's own
// sign-in window, and comes back with a one-time code; Apple's is the phone's.
import * as Apple from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { withNext } from "@/lib/next-path";
import { siteUrl } from "~/lib/config";
import { go } from "~/lib/navigate";
import { useDo } from "~/lib/use-action";
import { size } from "~/theme";
import { Button } from "~/ui/press";
import { Notice, T } from "~/ui/text";

const FAILED = "didn't go through. Please try again.";

export function OutsideSignIn({ next }: { next: string }) {
  const onDone = ({ result }: { result?: { error?: string } }) => { if (!result?.error) go(next, "replace"); };
  const google = useDo("exchangeCode", { onDone });
  const apple = useDo("signInWithApple", { onDone });
  const [failed, setFailed] = useState<string>();
  const [hasApple, setHasApple] = useState(false);
  useEffect(() => { void Apple.isAvailableAsync().then(setHasApple); }, []);

  const withGoogle = async () => {
    setFailed(undefined);
    try {
      const secret = Crypto.randomUUID() + Crypto.randomUUID();
      const check = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, secret);
      const back = Linking.createURL("/signin");
      const answer = await WebBrowser.openAuthSessionAsync(siteUrl(withNext("/auth/google", `/auth/app/return?to=${encodeURIComponent(back)}&check=${check}`)), back);
      if (answer.type !== "success") return;
      const code = Linking.parse(answer.url).queryParams?.code;
      if (typeof code === "string") await google.act({ code, secret });
      else setFailed(`Signing in with Google ${FAILED}`);
    } catch {
      setFailed(`Signing in with Google ${FAILED}`);
    }
  };

  const withApple = async () => {
    setFailed(undefined);
    try {
      const nonce = Crypto.randomUUID();
      const { identityToken, authorizationCode, fullName } = await Apple.signInAsync({ requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL], nonce });
      if (!identityToken) throw new Error("no token");
      await apple.act({ token: identityToken, nonce, name: [fullName?.givenName, fullName?.familyName].filter(Boolean).join(" "), code: authorizationCode ?? undefined });
    } catch (e) {
      if ((e as { code?: string }).code !== "ERR_REQUEST_CANCELED") setFailed(`Signing in with Apple ${FAILED}`);
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <T size={12} tone="muted" center>OR</T>
      <Notice>{failed ?? google.failure ?? google.state?.error ?? apple.failure ?? apple.state?.error}</Notice>
      <Button look="outline" caps={0.08} icon={<GoogleMark />} disabled={google.pending} onPress={() => void withGoogle()}>Continue with Google</Button>
      {hasApple && (
        <Apple.AppleAuthenticationButton buttonType={Apple.AppleAuthenticationButtonType.CONTINUE} buttonStyle={Apple.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
          cornerRadius={size.control / 2} style={{ height: size.control }} onPress={() => void withApple()} />
      )}
    </View>
  );
}

const GoogleMark = () => (
  <Svg width={20} height={20} viewBox="0 0 48 48">
    <Path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <Path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <Path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </Svg>
);
