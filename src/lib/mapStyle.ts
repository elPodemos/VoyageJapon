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
    background: '#f1e8d6',
    water: '#bcd0cf',
    green: '#dde0c2',
    landuse: '#ece2cd',
    building: '#e3d6bd',
    road: '#fbf6ea',
    roadMajor: '#f2d2b0',
    rail: '#b8a98e',
    boundary: '#a8564a',
    text: '#3b3027',
    textHalo: '#f6efe1',
    waterText: '#4d6f73',
    route: '#c8402f',
  },
  dark: {
    background: '#1c1916',
    water: '#1b2a2e',
    green: '#222820',
    landuse: '#211e1a',
    building: '#2b2621',
    road: '#37312a',
    roadMajor: '#5a3d2e',
    rail: '#4a4238',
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
    road: '#ffffff',
    roadMajor: '#f6d3dc',
    rail: '#cfbcc2',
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
    road: '#3a3035',
    roadMajor: '#5b3442',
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
        else if (/motorway|trunk|primary/.test(l)) trySet(map, id, 'line-color', p.roadMajor);
        else if (/road|highway|street|tunnel|bridge|path|minor|service/.test(l)) trySet(map, id, 'line-color', p.road);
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
