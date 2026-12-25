const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// This repo uses separate npm projects. Include only the pure shared domain
// code outside mobile; keep React and native dependencies resolved by Expo.
config.watchFolders = [
  ...config.watchFolders,
  path.resolve(__dirname, "../shared"),
];

// Resolve the local data provider before Metro builds the module graph.
// No diary server client or session creation code is needed in the personal APK.
if (process.env.EXPO_PUBLIC_PERSONAL === "1") {
  config.resolver.resolveRequest = (context, name, platform) => {
    if (name === "./src/SocialPanels") return { type: "empty" };
    if (
      (name === "./api" || name === "./src/api") &&
      path.resolve(path.dirname(context.originModulePath), name) ===
        path.join(__dirname, "src/api")
    ) {
      return {
        type: "sourceFile",
        filePath: path.join(__dirname, "src/personal.ts"),
      };
    }
    return context.resolveRequest(context, name, platform);
  };
}
module.exports = config;
