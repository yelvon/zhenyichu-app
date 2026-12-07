// Web preview support: Metro must treat .wasm as an asset so that
// expo-sqlite's wa-sqlite.wasm resolves on web. Without this,
// `npx expo export --platform web` fails with:
//   Unable to resolve "./wa-sqlite/wa-sqlite.wasm" from
//   "node_modules/expo-sqlite/web/worker.ts"
// Native (Android/iOS) builds are unaffected: they never load the web worker.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm');

module.exports = config;
