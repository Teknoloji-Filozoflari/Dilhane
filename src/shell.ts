import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";

// The notebook kept on the phone itself. See shell.web.ts for the web app.
let openConnection: (() => void) | null = null;
export function setConnection(open: (() => void) | null): void {
  openConnection = open;
}
export const connection = (): (() => void) | null => openConnection;
export const storageText = () => "Kayıtlar bu cihazda tutulur.";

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
