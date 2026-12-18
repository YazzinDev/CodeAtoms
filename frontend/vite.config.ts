import { readFileSync } from "node:fs";
import { lezer } from "@lezer/generator/rollup";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === "browser" ? "./" : "/",
  publicDir: mode === "browser" ? "../backend/build/public-browser" : "public",
  plugins: [
    react(),
    lezer(),
    {
      name: "uiw-license-text",
      generateBundle: {
        order: "post",
        /** Supplies the upstream text omitted from the UIW npm packages. */
        handler(_outputOptions, bundle) {
          const dependencyLicenses = bundle["licenses/dependencies.md"];
          // The supplement belongs to Vite's generated license asset.
          if (
            dependencyLicenses?.type !== "asset" ||
            typeof dependencyLicenses.source !== "string"
          ) {
            this.error("The dependency license file is missing.");
          }
          const uiwLicense = readFileSync(
            new URL("./licenses/uiw-react-codemirror.txt", import.meta.url),
            "utf8",
          ).trim();
          dependencyLicenses.source = dependencyLicenses.source.replace(
            /(^## @uiw\/(?:react-codemirror|codemirror-extensions-basic-setup) - [^\n]+\n)\s*(?=## |$)/gm,
            (_section, heading: string) => `${heading}\n${uiwLicense}\n\n`,
          );
        },
      },
    },
  ],
  build: {
    outDir: mode === "browser" ? "dist-browser" : "dist-rest",
    license: { fileName: "licenses/dependencies.md" },
    rolldownOptions: {
      output: {
        postBanner: "/* Dependency licenses: ../licenses/dependencies.md */",
      },
    },
  },
  server: { proxy: mode === "browser" ? undefined : { "/api": "http://127.0.0.1:8080" } },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx,js}"],
      exclude: ["**/*.d.ts"],
      reportsDirectory: "build/reports/coverage",
      reporter: ["text-summary", "html", "json-summary"],
    },
  },
}));
