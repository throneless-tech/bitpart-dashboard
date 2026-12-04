import { defineConfig } from "vitest/config";
import { transformAsync } from "@babel/core";
import path from "node:path";

const linguiMacros = {
  name: "lingui-macros",
  enforce: "pre",
  async transform(code, id) {
    if (!/\.(js|jsx|ts)$/.test(id) || id.includes("node_modules")) return null;
    if (!code.includes("/macro")) return null;
    const result = await transformAsync(code, {
      filename: id,
      babelrc: false,
      configFile: false,
      parserOpts: { plugins: ["jsx"] },
      plugins: ["@lingui/babel-plugin-lingui-macro"],
      sourceMaps: true,
    });
    return { code: result.code, map: result.map };
  },
};

export default defineConfig({
  plugins: [linguiMacros],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"),
    },
  },
  test: {
    environment: "node",
  },
});
