import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Standard Vite config for a React app
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
