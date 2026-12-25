/// <reference types="node" />
import type { ExpoConfig, ConfigContext } from "expo/config";
import {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
} from "expo/config-plugins";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";

export default ({ config }: ConfigContext): ExpoConfig => {
  const personal = process.env.EXPO_PUBLIC_PERSONAL === "1";
  const production =
    personal ||
    process.env.APP_ENV === "production" ||
    process.env.EAS_BUILD === "true";
  if (production && !personal) {
    const api = new URL(process.env.EXPO_PUBLIC_API_URL || "about:blank");
    if (
      api.protocol !== "https:" ||
      api.username ||
      api.password ||
      api.search ||
      api.hash
    )
      throw new Error(
        "Set EXPO_PUBLIC_API_URL to the HTTPS address of your diary server.",
      );
  }
  let updated: ExpoConfig = {
    ...config,
    name: personal ? "心晴·个人版" : "心晴",
    slug: "xinqing",
    scheme: personal ? undefined : config.scheme,
    android: {
      ...config.android,
      package: personal ? "cn.xinqing.diary.personal" : "cn.xinqing.diary",
      allowBackup: false,
      ...(production && {
        blockedPermissions: [
          "android.permission.SYSTEM_ALERT_WINDOW",
          "android.permission.USE_BIOMETRIC",
          "android.permission.USE_FINGERPRINT",
          "android.permission.READ_EXTERNAL_STORAGE",
          "android.permission.WRITE_EXTERNAL_STORAGE",
          "android.permission.READ_MEDIA_IMAGES",
          "android.permission.READ_MEDIA_VIDEO",
          "android.permission.READ_MEDIA_AUDIO",
        ],
      }),
    },
    ios: {
      ...config.ios,
      infoPlist: {
        ...config.ios?.infoPlist,
        NSAppTransportSecurity: production
          ? { NSAllowsArbitraryLoads: false }
          : { NSAllowsLocalNetworking: true },
      },
    },
  };
  updated = withAndroidManifest(updated, (value) => {
    const application = value.modResults.manifest.application?.[0];
    if (!application) throw new Error("Missing Android application");
    application.$["android:usesCleartextTraffic"] = production
      ? "false"
      : "true";
    application.$["android:allowBackup"] = "false";
    application.$["android:fullBackupContent"] = "false";
    application.$["android:dataExtractionRules"] = "@xml/diary_exclusions";
    if (personal) {
      for (const activity of application.activity ?? []) {
        activity["intent-filter"] = activity["intent-filter"]?.filter(
          (filter) =>
            !filter.action?.some(
              (action) =>
                action.$["android:name"] === "android.intent.action.VIEW",
            ),
        );
      }
    }
    return value;
  });
  updated = withDangerousMod(updated, [
    "android",
    (value) => {
      const dir = path.join(
        value.modRequest.platformProjectRoot,
        "app/src/main/res/xml",
      );
      mkdirSync(dir, { recursive: true });
      const assets = path.join(
        value.modRequest.platformProjectRoot,
        "app/src/main/assets",
      );
      mkdirSync(assets, { recursive: true });
      for (const file of ["LICENSE", "THIRD_PARTY_NOTICES"]) {
        copyFileSync(
          path.resolve(value.modRequest.projectRoot, "..", file),
          path.join(assets, file + ".txt"),
        );
      }
      const exclude = [
        "root",
        "file",
        "database",
        "sharedpref",
        "external",
        "device_root",
        "device_file",
        "device_database",
        "device_sharedpref",
      ]
        .map((domain) => `<exclude domain="${domain}" path="." />`)
        .join("\n");
      writeFileSync(
        path.join(dir, "diary_exclusions.xml"),
        `<data-extraction-rules>
<cloud-backup>${exclude}</cloud-backup>
<device-transfer>${exclude}</device-transfer>
</data-extraction-rules>\n`,
      );
      return value;
    },
  ]);
  if (personal || process.env.EAS_BUILD !== "true") {
    updated = withAppBuildGradle(updated, (value) => {
      // Leave release unsigned until the local signing step. Keep debug builds intact.
      const debugKey =
        /(\brelease\s*\{[^{}]*?)signingConfig signingConfigs\.debug/;
      if (!debugKey.test(value.modResults.contents))
        throw new Error("Review the Expo signing template before building.");
      value.modResults.contents = value.modResults.contents.replace(
        debugKey,
        "$1",
      );
      // Native assertions can include absolute source paths via __FILE__.
      // Remap them at compile time without changing build inputs or signatures.
      const project = path.resolve(value.modRequest.projectRoot, "..");
      const roots = [
        process.env.GRADLE_USER_HOME || path.join(os.homedir(), ".gradle"),
        project,
        path.join(os.tmpdir(), path.basename(project)),
        os.homedir(),
      ];
      const flags = [...new Set(roots)].map((root) =>
        JSON.stringify("-ffile-prefix-map=" + root + "=/build"),
      );
      value.modResults.contents = value.modResults.contents.replace(
        "defaultConfig {",
        `defaultConfig {
        externalNativeBuild {
            cmake { cppFlags ${flags.join(", ")} }
        }`,
      );
      return value;
    });
  }
  return updated;
};
