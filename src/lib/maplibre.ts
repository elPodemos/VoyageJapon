// MapLibre v6 charge son worker à côté de son module : on le fait empaqueter
// par Vite (?worker&url) pour que ça marche en dev comme sur GitHub Pages.
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

maplibregl.setWorkerUrl(workerUrl);

export { maplibregl };
