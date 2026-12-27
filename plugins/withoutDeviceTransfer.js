const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

// "root" does not cover the folders that have a domain of their own.
const DOMAINS = [
  "root", "file", "database", "sharedpref", "external",
  "device_root", "device_file", "device_database", "device_sharedpref",
];
const excludeAll = DOMAINS.map((domain) => `    <exclude domain="${domain}" path="."/>`).join("\n");
const RULES = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${excludeAll}
  </cloud-backup>
  <device-transfer>
${excludeAll}
  </device-transfer>
</data-extraction-rules>
`;

/**
 * From Android 12, some phones still copy the app's data when moving to a new
 * phone even with `allowBackup` off. Only these rules leave it out.
 *
 * @type {import("expo/config-plugins").ConfigPlugin}
 */
const withoutDeviceTransfer = (config) => {
  config = withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    application.$["android:dataExtractionRules"] = "@xml/no_data_extraction";
    return mod;
  });
  return withDangerousMod(config, ["android", async (mod) => {
    const folder = join(mod.modRequest.platformProjectRoot, "app/src/main/res/xml");
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, "no_data_extraction.xml"), RULES);
    return mod;
  }]);
};

module.exports = withoutDeviceTransfer;
