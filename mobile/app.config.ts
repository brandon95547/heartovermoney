import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Heart Over Money",
  slug: "heart-over-money",
  version: "1.0.0",
  scheme: "heartovermoney",
  orientation: "default",
  userInterfaceStyle: "light",
  icon: "./assets/icon.png",
  ios: {
    bundleIdentifier: "com.heartovermoney.app",
    supportsTablet: true,
    usesAppleSignIn: true,
    config: { usesNonExemptEncryption: false },
  },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-web-browser",
    "expo-apple-authentication",
    ["expo-secure-store", { faceIDPermission: false }],
    ["expo-splash-screen", { image: "./assets/splash.png", imageWidth: 90, backgroundColor: "#ffffff" }],
    ["expo-camera", { cameraPermission: "Take photos at the event and post them for the other guests.", microphonePermission: false, recordAudioAndroid: false }],
    ["expo-image-picker", { photosPermission: "Choose a photo to post at the event.", cameraPermission: false, microphonePermission: false }],
    "expo-notifications",
  ],
  experiments: { typedRoutes: false },
  // The project on Expo that makes the builds and sends the notifications.
  extra: { eas: { projectId: "c80a8cac-e457-48af-b875-8880a3bab1f4" } },
};

export default config;
