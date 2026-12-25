import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // This Worker only serves files, so there is nothing to debug. The inspector's shared default port
  // stops dev servers that start at the same moment.
  plugins: [react(), cloudflare({ inspectorPort: false })],
  server: { port: 5173 },
});
