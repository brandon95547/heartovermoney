// The app shares the website's types and its pure modules (money, dates, auction phases) through
// `@/`, which tsconfig.json points at ../src. Metro has to be told to watch that folder.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, "../src/lib")];

module.exports = config;
