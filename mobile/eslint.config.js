// The app's linter, which also keeps its structure: app → features and frame → ui and lib → theme.
const { defineConfig, globalIgnores } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

const { readdirSync } = require("node:fs");
const features = readdirSync("src/features");
const keepOut = (files, patterns) => ({ files, rules: { "no-restricted-imports": ["error", { patterns }] } });
// What comes from the website is its types and its plain logic, never what runs on a server.
const website = { group: ["@/app/*", "@/components/*", "@/db", "@/db/*"], allowTypeImports: true, message: "Only types may come from here: the app has its own code." };

module.exports = defineConfig([
  ...expo,
  globalIgnores([".expo/*", "dist/*"]),
  // Text here is never HTML: an apostrophe is only an apostrophe.
  { rules: { "react/no-unescaped-entities": "off" } },
  keepOut(["src/app/**"], [website]),
  keepOut(["src/ui/**", "src/lib/**"], [website, { group: ["~/features/*", "~/frame/*"], message: "Shared code never imports a feature." }]),
  keepOut(["src/frame/**"], [website, { group: ["~/features/*"], message: "The frame is on every screen: it never imports a feature." }]),
  ...features.map((name) => keepOut([`src/features/${name}/**`], [website, { group: ["~/features/*", `!~/features/${name}`], message: "A feature never imports another: move what they share to ui or lib." }])),
]);
