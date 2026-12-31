import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Builds the site
// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // marked-subbable is linked from a sibling repo with its own node_modules;
    // without this the build bundles a second React and its hooks crash.
    dedupe: ["react", "react-dom"],
    alias: {
      "@": `${import.meta.dirname}/src`,
    },
  },
  build: {
    outDir: "../../docs",
    rolldownOptions: {
      input: {
        site: "./index.html",
      },
    },
  },
  // instead of having absolute paths pointing at assets in `index.html`, use
  // relative paths. Works better with github pages where /assets/foobar.js
  // referes to another site
  base: "./",
});
