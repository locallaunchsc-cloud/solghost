const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const protocolRoot = path.resolve(__dirname, "../protocol");

config.watchFolders = [protocolRoot];
config.resolver.extraNodeModules = {
  buffer: require.resolve("buffer"),
  crypto: require.resolve("crypto-browserify"),
  stream: require.resolve("stream-browserify"),
  process: require.resolve("process/browser"),
};

module.exports = config;
