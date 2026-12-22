// The app may connect to a server at home, which usually has no https. Android
// blocks plain http unless the app declares it; src/server-address.ts accepts
// it only for addresses inside a private network.
const { withAndroidManifest, AndroidConfig } = require("expo/config-plugins");

module.exports = (config) =>
  withAndroidManifest(config, (result) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
      result.modResults,
    );
    application.$["android:usesCleartextTraffic"] = "true";
    return result;
  });
