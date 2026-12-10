export type Level = 'tract' | 'neighborhood' | 'beat';

export interface LevelCfg {
  label: string; noun: string; facts: string; keyCol: string;
  boundary: string; boundaryProp: string;
}

export const LEVELS: Record<Level, LevelCfg> = {
  tract: { label: 'Tracts', noun: 'census tracts', facts: 'tract_facts.json', keyCol: 'ct_2020', boundary: 'tracts.geojson', boundaryProp: 'GEOID' },
  neighborhood: { label: 'Neighborhoods', noun: 'super neighborhoods', facts: 'neighborhood_facts.json', keyCol: 'neighborhood_code', boundary: 'neighborhoods.geojson', boundaryProp: 'geo_id' },
  beat: { label: 'Police beats', noun: 'police beats', facts: 'beat_facts.json', keyCol: 'beat', boundary: 'beats.geojson', boundaryProp: 'beat' },
};

export const DATA_URL = `${import.meta.env.BASE_URL}data/`;
export const BASEMAP = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
export const HOUSTON = { center: [-95.37, 29.76] as [number, number], zoom: 9.5, pitch: 45 };
export const MIN_POP = 500;
export const EXTRUDE_M = 14000;
// Rice palette (mirrors :root in styles.css)
export const PALETTE = { riceBlue: '#00205B', darkBlueGray: '#303B61', lightGray: '#E0E2E6' };
export const NO_DATA = PALETTE.lightGray;
// sequential low -> high: warm-yellow tint, warm-yellow, brick-red, burgundy
export const RAMP = ['#F4D09C', '#E9A139', '#C04829', '#68132E'];
export const OUTLINE = { base: 'rgba(48,59,97,0.28)', hover: PALETTE.riceBlue, sel: PALETTE.riceBlue };
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const AGAINST = ['Person', 'Property', 'Society'];
export const SOURCE = 'https://www.kinderudp.org/#/datasetCatalog/zd9nq6oqnl07';

export const COUNTIES: Record<string, string> = {
  '039': 'Brazoria', '071': 'Chambers', '157': 'Fort Bend', '167': 'Galveston', '201': 'Harris',
  '291': 'Liberty', '339': 'Montgomery', '473': 'Waller', '481': 'Wharton',
};
export const HOURS = ['00-05 Overnight', '06-11 Morning', '12-17 Afternoon', '18-23 Evening'];
export const RESIDENCE = 'Residence, Home (Includes Apartment)';
