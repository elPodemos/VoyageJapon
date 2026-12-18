import type { ExpressionSpecification, Map as MLMap } from 'maplibre-gl';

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
  },
};

const FRENCH_NAME: ExpressionSpecification = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']];

function trySet(map: MLMap, id: string, prop: string, value: unknown) {
  try {
    (map.setPaintProperty as (id: string, prop: string, value: unknown) => void).call(map, id, prop, value);
  } catch {
    /* propriété non applicable à ce calque */
  }
}

/** Recolore le style Positron aux couleurs du thème et affiche les noms en français. */
export function applyMapTheme(map: MLMap, mode: 'light' | 'dark') {
  const p = WASHI[mode];
  const layers = map.getStyle()?.layers ?? [];
  for (const layer of layers) {
    const id = layer.id;
    const l = id.toLowerCase();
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
