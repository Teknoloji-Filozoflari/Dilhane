import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Button } from "../notebook/components/ui";
import { colors, styles } from "../notebook/styles";
import { checkServer, isSameOrigin } from "../server-address";
import { speak, stopSpeaking } from "../speech";
import { scheme } from "../theme";
import { parsePageMessage } from "./messages";

const ASK_BACK = `window.ReactNativeWebView.postMessage(JSON.stringify({
  type: "back",
  handled: !!(window.englishDeskBack && window.englishDeskBack()),
})); true;`;

async function shareFile(name: string, mime: string, base64: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(base64, { encoding: "base64" });
  await Sharing.shareAsync(file.uri, {
    mimeType: mime,
    dialogTitle: "Dosyayı kaydet veya paylaş",
  });
}

// The web app of the person's server, with the few things a web view lacks.
// Its sign-in page asks for the password; the app itself never sees it.
export function ServerNotebook({
  origin,
  onConnection,
}: {
  origin: string;
  onConnection: () => void;
}) {
  const web = useRef<WebView>(null);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState("");
  const lastBack = useRef(0);
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (failure || !ready) return false;
        web.current?.injectJavaScript(ASK_BACK);
        return true;
      },
    );
    return () => subscription.remove();
  }, [failure, ready]);

  async function failed() {
    setReady(false);
    // The check knows more than the web view about what went wrong.
    const reason = await checkServer(origin, fetch).then(
      () => "Sayfa açılamadı. Tekrar dene.",
      (error: Error) => error.message,
    );
    setFailure(reason);
  }
  function retry() {
    setFailure("");
    setAttempt((value) => value + 1);
  }
  function onMessage({ nativeEvent }: WebViewMessageEvent) {
    if (!isSameOrigin(nativeEvent.url, origin)) return;
    const message = parsePageMessage(nativeEvent.data);
    if (message?.type === "ready") setReady(true);
    else if (message?.type === "connection") onConnection();
    else if (message?.type === "speak")
      speak(message.text, message.rate, message.language, () =>
        web.current?.injectJavaScript("window.englishDeskSpoken?.(); true;"),
      );
    else if (message?.type === "stop") stopSpeaking();
    else if (message?.type === "file")
      shareFile(message.name, message.mime, message.base64).catch(() =>
        Alert.alert("Dosya kaydedilemedi", "Tekrar dene."),
      );
    else if (message?.type === "back" && !message.handled) {
      if (Date.now() - lastBack.current < 2000) BackHandler.exitApp();
      else
        ToastAndroid.show("Çıkmak için bir daha geri bas", ToastAndroid.SHORT);
      lastBack.current = Date.now();
    }
  }
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        barStyle={scheme === "dark" ? "light-content" : "dark-content"}
      />
      {!ready && (
        // Also on the sign-in page: the way back must never be missing.
        <View style={s.bar}>
          <Text numberOfLines={1} style={s.address}>
            {origin}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onConnection}
            hitSlop={12}
          >
            <Text style={s.change}>Bağlantıyı değiştir</Text>
          </Pressable>
        </View>
      )}
      {failure ? (
        <View style={s.failure}>
          <Text accessibilityRole="header" style={styles.h2}>
            Sunucuya bağlanılamadı
          </Text>
          <Text accessibilityRole="alert" style={styles.muted}>
            {failure}
          </Text>
          <Button onPress={retry}>Tekrar dene</Button>
          <Button secondary onPress={onConnection}>
            Bağlantı ayarları
          </Button>
        </View>
      ) : (
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <WebView
            key={attempt}
            ref={web}
            source={{ uri: origin + "/" }}
            style={{ flex: 1, backgroundColor: colors.background }}
            originWhitelist={["http://*", "https://*"]}
            // Only the server's own pages open here; links go to the browser.
            onShouldStartLoadWithRequest={({ url }) => {
              if (isSameOrigin(url, origin)) return true;
              if (/^https?:\/\//.test(url)) void Linking.openURL(url);
              return false;
            }}
            onLoadStart={() => setReady(false)}
            onError={() => void failed()}
            onHttpError={({ nativeEvent }) => {
              // 401 is the sign-in page.
              if (
                nativeEvent.statusCode !== 401 &&
                nativeEvent.url === origin + "/"
              )
                void failed();
            }}
            onRenderProcessGone={retry}
            onMessage={onMessage}
            setSupportMultipleWindows={false}
            allowFileAccess={false}
            mixedContentMode="never"
            thirdPartyCookiesEnabled={false}
            mediaPlaybackRequiresUserAction={false}
            textZoom={100}
            overScrollMode="never"
            downloadingMessage="Dosya İndirilenler klasörüne kaydediliyor…"
            lackPermissionToDownloadMessage="Dosyayı kaydetmek için depolama izni gerekiyor."
          />
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.sidebar,
  },
  address: { flexShrink: 1, fontSize: 13, color: colors.sidebarMuted },
  change: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
  failure: { flex: 1, justifyContent: "center", gap: 14, padding: 24 },
});
