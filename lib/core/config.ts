export const GEMINI_MODEL = 'gemini-2.5-flash';

export const REGION_NAME = 'Coromandel Coastal Sector';
export const REGION_CENTER = {
  lat: 16.5062,
  lng: 80.648,
};

export const HAZARD_BLOCK_THRESHOLD = 0.78;
export const HAZARD_PENALTY_FACTOR = 4.5;
export const LOW_STOCK_THRESHOLD = 30;
export const BASE_TICK_MS = 1000;
export const MAX_MESSAGE_LOG = 180;
export const LOCAL_STORAGE_KEY = 'aegis-swarm-state-v1';

export const SUPPLY_ITEMS = [
  'food',
  'water',
  'medicine',
  'blankets',
  'tents',
  'fuel',
  'first_aid',
] as const;
