import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Custom resolver plugin to normalize resolved module paths containing '#' (hash)
// to standard Windows absolute file paths. This prevents Vite/Rollup from
// treating the hash symbol as a URL fragment delimiter.
const hashPathFixPlugin = () => {
  return {
    name: "hash-path-fix",
    enforce: "pre", // Run before Vite's core internal loader plugins
    async resolveId(source, importer, options) {
      if (source.startsWith("\0")) {
        return null;
      }

      // 1. Manually resolve relative imports or local project files to bypass default resolver failures
      if (importer && importer.includes("#")) {
        if (source.startsWith(".") || source.startsWith("/") || source.startsWith("src/")) {
          const dir = path.dirname(importer);
          const resolvedPath = path.resolve(dir, source);
          return resolvedPath;
        }
      }

      // 2. Call the default Rollup resolver forwarding options parameter
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (resolved && resolved.id) {
        // If the resolved ID is a real file path containing '#', normalize it
        if (resolved.id.includes("#") && !resolved.id.startsWith("\0")) {
          const absolutePath = path.resolve(resolved.id);
          return {
            ...resolved,
            id: absolutePath
          };
        }
        return resolved;
      }
      return null;
    },

    load(id) {
      // If the ID contains '#' and is not a virtual module, normalize it and load it.
      if (id.includes("#") && !id.startsWith("\0")) {
        // Fix Rollup's fragment-appending bug: e.g. removeClass.js#\HackRythm-v2v...
        let cleanId = id;
        const extMatch = id.match(/(\.(?:js|jsx|css|json|svg|mjs))#/i);
        if (extMatch) {
          const ext = extMatch[1];
          cleanId = id.split(ext + "#")[0] + ext;
        }

        let current = cleanId;
        while (current) {
          try {
            // Check direct file or append common extensions
            let foundPath = null;
            if (fs.existsSync(current) && fs.statSync(current).isFile()) {
              foundPath = current;
            } else {
              for (const ext of [".js", ".jsx", ".mjs", ".json"]) {
                const testPath = current + ext;
                if (fs.existsSync(testPath) && fs.statSync(testPath).isFile()) {
                  foundPath = testPath;
                  break;
                }
              }
            }

            if (foundPath) {
              return fs.readFileSync(foundPath, "utf-8");
            }
          } catch (e) {
            // Ignore filesystem errors during walk
          }

          const lastSlash = Math.max(current.lastIndexOf("/"), current.lastIndexOf("\\"));
          if (lastSlash === -1) break;
          current = current.slice(0, lastSlash);
        }
      }
      return null;
    }
  };
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), hashPathFixPlugin()],
  base: "./",
  ...(mode === "development" && {
    server: {
      proxy: {
        "/api": {
          target: "http://127.0.0.1:8000",
          changeOrigin: true,
          secure: false,
        },
        "/health": {
          target: "http://127.0.0.1:8000",
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }),
}));

