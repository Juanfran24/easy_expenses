const { AndroidConfig, withAndroidStyles } = require("expo/config-plugins");

/**
 * Android's three-button bar takes its background from the phone's light or dark
 * mode, so on a phone in light mode it was white under a dark app. The app is
 * always dark: without the system's contrast layer the bar shows the app behind
 * it, with light buttons.
 *
 * The button colour also goes in the splash theme: Android reads it when it
 * creates the window, before switching to the app's theme.
 *
 * @type {import("expo/config-plugins").ConfigPlugin}
 */
const withDarkNavigationBar = (config) =>
  withAndroidStyles(config, (mod) => {
    const app = AndroidConfig.Styles.getAppThemeGroup();
    const splash = { name: "Theme.App.SplashScreen", parent: "Theme.SplashScreen" };
    const contrast = { name: "android:enforceNavigationBarContrast", targetApi: "29" };
    const lightBar = { name: "android:windowLightNavigationBar", targetApi: "27" };
    for (const [parent, item] of [[app, contrast], [app, lightBar], [splash, lightBar]]) {
      mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, { add: true, parent, ...item, value: "false" });
    }
    return mod;
  });

module.exports = withDarkNavigationBar;
