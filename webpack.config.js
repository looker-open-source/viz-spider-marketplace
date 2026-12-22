var path = require("path");

const webpack = require("webpack");
const TerserPlugin = require("terser-webpack-plugin");

const COPYRIGHT_BANNER = [
  "// © 2019 Google LLC.  All rights reserved.",
  "//",
  "// This software is subject to the Google Cloud Terms of Service, as",
  '// modified by the "General Software Terms" of the Google Cloud Service Specific Terms, available at: https://cloud.google.com/terms/service-terms.',
  "",
].join("\n");

class CopyrightBannerPlugin {
  apply(compiler) {
    compiler.hooks.compilation.tap("CopyrightBannerPlugin", (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: "CopyrightBannerPlugin",
          stage: webpack.Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 1,
        },
        () => {
          for (const chunk of compilation.chunks) {
            if (!chunk.canBeInitial()) {
              continue;
            }
            for (const file of chunk.files) {
              if (!file.endsWith(".js")) {
                continue;
              }
              compilation.updateAsset(
                file,
                (old) =>
                  new webpack.sources.ConcatSource(COPYRIGHT_BANNER, "\n", old)
              );
            }
          }
        }
      );
    });
  }
}

var webpackConfig = {
  mode: "production",
  entry: {
    spider: "./src/spider.js",
  },
  devServer: {
    static: {
      directory: path.resolve(__dirname, "dist"),
    },
    server: "https",
    port: 8080,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, OPTIONS",
      "Access-Control-Allow-Headers":
        "X-Requested-With, content-type, Authorization",
    },
    allowedHosts: "all",
  },
  output: {
    hashFunction: "sha256",
    filename: "bundle.js",
    path: path.resolve(__dirname, "dist"),
    library: "[name]",
    libraryTarget: "umd",
  },
  resolve: {
    extensions: [".js"],
    modules: [path.join(__dirname, "../src"), "node_modules"],
  },
  plugins: [new TerserPlugin(), new CopyrightBannerPlugin()],
  module: {
    rules: [{ test: /\.(js|jsx)$/, use: "babel-loader" }],
  },
  stats: {},
};

module.exports = webpackConfig;
