module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    // CATATAN: tidak perlu nambahin 'react-native-reanimated/plugin' atau
    // 'react-native-worklets/plugin' manual di sini. Sejak Reanimated 4 +
    // Expo SDK 50+, babel-preset-expo otomatis mendeteksi & mengkonfigurasi
    // Worklets Babel plugin begitu react-native-worklets ter-install.
    // Nambahin manual malah berisiko duplicate-plugin error.
  };
};
