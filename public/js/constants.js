/**
 * Client application constants.
 */

export const BANDS = [
  { max: 50, name: 'Good', msg: 'Air is clean. Enjoy the outdoors.', color: '#2e7d32' },
  {
    max: 100,
    name: 'Moderate',
    msg: 'Acceptable for most. Very sensitive people should take it easier.',
    color: '#8a6d00'
  },
  {
    max: 150,
    name: 'Unhealthy for sensitive groups',
    msg: 'Children, older adults and people with lung or heart conditions should cut back on outdoor effort.',
    color: '#b45309'
  },
  {
    max: 200,
    name: 'Unhealthy',
    msg: 'Everyone may feel effects. Limit time outdoors, especially exercise.',
    color: '#b3261e'
  },
  {
    max: 300,
    name: 'Very unhealthy',
    msg: 'Stay indoors where you can. Wear a well-fitted N95 or FFP2 mask if you must go out.',
    color: '#7b1fa2'
  },
  {
    max: Infinity,
    name: 'Hazardous',
    msg: 'Emergency conditions. Stay indoors with windows shut and avoid all outdoor effort.',
    color: '#6d1b3b'
  }
];

export const CO2_FACTORS = {
  car: 0.17,
  bike: 0.07,
  auto: 0.09,
  bus: 0.08,
  metro: 0.03,
  walk: 0
};

export const MODE_NAMES = {
  car: 'car',
  bike: 'motorbike',
  auto: 'auto-rickshaw',
  bus: 'bus',
  metro: 'metro',
  walk: 'walking or cycling'
};

export const DEFAULT_AIR = {
  aqi: 268,
  pm25: 128,
  pm10: 210
};

export const GEMINI_MODEL = 'gemini-2.5-flash';
