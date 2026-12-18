import type { ExpressionSpecification, Map as MLMap } from 'maplibre-gl';
import type { ThemeName } from './theme';

// Tuiles vectorielles OpenStreetMap gratuites, sans clé : https://openfreemap.org
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

interface Palette {
  background: string;
  water: string;
  green: string;
  landuse: string;
  building: string;
  road: string;
  roadMajor: string;
  rail: string;
  boundary: string;
  text: string;
  textHalo: string;
  waterText: string;
  route: string;
}

const WASHI: Record<'light' | 'dark', Palette> = {
  light: {
    background: '#f2eadb',
    water: '#b3c7c9',
    green: '#dcdcc0',
    landuse: '#eee5d3',
    building: '#e4d9c4',
    road: '#f8f3e8',
    roadMajor: '#e3d3b6',
    rail: '#c2b49b',
    boundary: '#b26a5c',
    text: '#3a3129',
    textHalo: '#f4ecdd',
    waterText: '#4f7178',
    route: '#c8402f',
  },
  dark: {
    background: '#1c1916',
    water: '#16242a',
    green: '#20251e',
    landuse: '#211e1a',
    building: '#29241f',
    road: '#302b25',
    roadMajor: '#433a30',
    rail: '#3d362e',
    boundary: '#b0574a',
    text: '#dccdb3',
    textHalo: '#1c1916',
    waterText: '#7fa0a3',
    route: '#e0573f',
  },
};

const SAKURA: Record<'light' | 'dark', Palette> = {
  light: {
    background: '#f8f1f0',
    water: '#d5e1e9',
    green: '#e5eadb',
    landuse: '#f3eaea',
    building: '#ede0e2',
    road: '#fdf9f8',
    roadMajor: '#efdcdf',
    rail: '#d6c7cb',
    boundary: '#d4607f',
    text: '#4a3a40',
    textHalo: '#fbf6f4',
    waterText: '#6a8597',
    route: '#d4607f',
  },
  dark: {
    background: '#1f1a1d',
    water: '#1c2430',
    green: '#222822',
    landuse: '#241e21',
    building: '#2d2529',
    road: '#332a2f',
    roadMajor: '#47353c',
    rail: '#4a3f44',
    boundary: '#f08aa6',
    text: '#e8d8de',
    textHalo: '#1f1a1d',
    waterText: '#8aa3b8',
    route: '#f08aa6',
  },
};

const PALETTES: Record<ThemeName, Record<'light' | 'dark', Palette>> = { washi: WASHI, sakura: SAKURA };

const FRENCH_NAME: ExpressionSpecification = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']];

function trySet(map: MLMap, id: string, prop: string, value: unknown) {
  try {
    (map.setPaintProperty as (id: string, prop: string, value: unknown) => void).call(map, id, prop, value);
  } catch {
    /* propriété non applicable à ce calque */
  }
}

/**
 * Recolore le style Positron selon le thème courant (lu sur <html data-theme data-mode>)
 * et affiche les noms en français.
 */
export function applyMapTheme(map: MLMap) {
  const root = document.documentElement.dataset;
  const theme: ThemeName = root.theme === 'sakura' ? 'sakura' : 'washi';
  const mode = root.mode === 'dark' ? 'dark' : 'light';
  const p = PALETTES[theme][mode];
  const layers = map.getStyle()?.layers ?? [];
  for (const layer of layers) {
    const id = layer.id;
    const l = id.toLowerCase();
    if (id === 'route') {
      trySet(map, id, 'line-color', p.route);
      continue;
    }
    if (id === 'route-casing') {
      trySet(map, id, 'line-color', p.textHalo);
      continue;
    }
    switch (layer.type) {
      case 'background':
        trySet(map, id, 'background-color', p.background);
        break;
      case 'fill': {
        let c: string | null = null;
        if (l.includes('water')) c = p.water;
        else if (/park|wood|grass|forest|landcover|nature/.test(l)) c = p.green;
        else if (l.includes('building')) c = p.building;
        else if (/landuse|residential|aeroway/.test(l)) c = p.landuse;
        if (c) {
          trySet(map, id, 'fill-color', c);
          trySet(map, id, 'fill-outline-color', c);
        }
        break;
      }
      case 'line':
        if (/water|river/.test(l)) trySet(map, id, 'line-color', p.water);
        else if (/rail|transit/.test(l)) trySet(map, id, 'line-color', p.rail);
        else if (l.includes('boundary')) trySet(map, id, 'line-color', p.boundary);
        else if (/motorway|trunk|primary/.test(l)) {
          trySet(map, id, 'line-color', p.roadMajor);
          trySet(map, id, 'line-opacity', ['interpolate', ['linear'], ['zoom'], 5, 0.55, 10, 1]);
        } else if (/road|highway|street|tunnel|bridge|path|minor|service/.test(l)) {
          trySet(map, id, 'line-color', p.road);
          // routes secondaires : effacées quand on voit tout le pays, nettes en ville
          trySet(map, id, 'line-opacity', ['interpolate', ['linear'], ['zoom'], 7, 0.25, 12, 0.8, 14, 1]);
        }
        break;
      case 'symbol': {
        const isWater = /water|ocean|sea|lake/.test(l);
        trySet(map, id, 'text-color', isWater ? p.waterText : p.text);
        trySet(map, id, 'text-halo-color', p.textHalo);
        const field = map.getLayoutProperty(id, 'text-field');
        if (field && JSON.stringify(field).includes('name')) {
          map.setLayoutProperty(id, 'text-field', FRENCH_NAME);
        }
        break;
      }
    }
  }
}

export const JAPAN_BOUNDS: [[number, number], [number, number]] = [
  [128.5, 30.5],
  [146.2, 45.6],
];
