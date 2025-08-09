import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    sveltekit(),
    tailwindcss(),],
  optimizeDeps: {
    exclude: ["@met4citizen/talkinghead"],
  },
  server: {
    host: '0.0.0.0',
    port: 5173
  }
});