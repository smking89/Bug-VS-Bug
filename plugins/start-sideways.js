// The app may turn both ways, because Settings has an upright game, but on Android it opens sideways.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = (config) => withAndroidManifest(config, (c) => {
  AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults).$['android:screenOrientation'] = 'landscape';
  return c;
});
