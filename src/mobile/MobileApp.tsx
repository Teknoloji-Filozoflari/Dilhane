import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { LibraryRoot } from "../notebook/LibraryRoot";
import { colors, styles } from "../notebook/styles";
import { LOCAL, parseConnection, type Connection } from "../server-address";
import { setConnection } from "../shell";
import { ConnectionModal } from "./ConnectionModal";
import { ServerNotebook } from "./ServerNotebook";

const CONNECTION_KEY = "english-desk-connection";

// Like the desktop app: the notebook on the phone, unless the person chose
// their own server. Choosing one leaves the other as it is.
export function MobileApp() {
  const [connection, choose] = useState<Connection | null>(null);
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    setConnection(() => setChoosing(true));
    AsyncStorage.getItem(CONNECTION_KEY)
      .then((text) => choose(parseConnection(text)))
      .catch(() => choose(LOCAL));
    return () => setConnection(null);
  }, []);
  async function save(next: Connection) {
    await AsyncStorage.setItem(CONNECTION_KEY, JSON.stringify(next));
    choose(next);
    setChoosing(false);
  }
  if (!connection)
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.ink} />
      </View>
    );
  return (
    <>
      {connection.mode === "server" ? (
        <ServerNotebook
          key={connection.origin}
          origin={connection.origin}
          onConnection={() => setChoosing(true)}
        />
      ) : (
        <LibraryRoot />
      )}
      {choosing && (
        <ConnectionModal
          current={connection}
          onSave={save}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
}
