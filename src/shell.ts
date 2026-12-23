import { useEffect, useRef } from "react";
import { BackHandler, Linking } from "react-native";

// The notebook kept on the phone itself. See shell.web.ts for the web app.
let openConnection: (() => void) | null = null;
export function setConnection(open: (() => void) | null): void {
  openConnection = open;
}
export const connection = (): (() => void) | null => openConnection;
export const storageText = () => "Kayıtlar bu cihazda tutulur.";

// Google Play requires the policy inside the app as well as in the store.
const PRIVACY_POLICY =
  "https://github.com/Teknoloji-Filozoflari/Dilhane/blob/main/docs/GIZLILIK.md";
export const privacyPolicy: (() => void) | null = () => {
  void Linking.openURL(PRIVACY_POLICY);
};

// Dialogs answer the back button themselves.
export function useShell(onBack: () => boolean): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () =>
      latest.current(),
    );
    return () => subscription.remove();
  }, []);
}
