import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relative : fonctionne sur https://<user>.github.io/<repo>/ sans config
export default defineConfig({
  plugins: [react()],
  base: './',
  worker: { format: 'es' },
  build: {
    // MapLibre seul fait ~1 Mo : c'est attendu, inutile d'avertir
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        // Librairies dans des fichiers séparés : elles restent en cache
        // d'un déploiement à l'autre, seul le code de l'app est retéléchargé.
        codeSplitting: {
          groups: [
            { name: 'maplibre', test: /node_modules[\\/]maplibre-gl/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
});
