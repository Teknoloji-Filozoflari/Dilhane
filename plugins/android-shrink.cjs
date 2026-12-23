// Release builds leave out the code and resources the app never uses (R8).
// Google Play asks for this in larger apps, and the download gets smaller.
const { withGradleProperties } = require("expo/config-plugins");

const SETTINGS = {
  "android.enableMinifyInReleaseBuilds": "true",
  "android.enableShrinkResourcesInReleaseBuilds": "true",
};

module.exports = (config) =>
  withGradleProperties(config, (result) => {
    result.modResults = [
      ...result.modResults.filter((item) => !(item.key in SETTINGS)),
      ...Object.entries(SETTINGS).map(([key, value]) => ({
        type: "property",
        key,
        value,
      })),
    ];
    return result;
  });
