import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relative : fonctionne sur https://<user>.github.io/<repo>/ sans config
export default defineConfig({
  plugins: [react()],
  base: './',
  worker: { format: 'es' },
});
