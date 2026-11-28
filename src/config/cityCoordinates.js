/**
 * Built-in coordinate table for major Indian smog-belt and metropolitan cities.
 * Serves as an immediate, resilient zero-network fallback when external geocoding
 * services (Open-Meteo or Google Maps) are blocked, rate-limited, or offline.
 */

export const BUILTIN_CITIES = {
  delhi: {
    name: 'Delhi',
    latitude: 28.6139,
    longitude: 77.209,
    formattedAddress: 'Delhi, India'
  },
  'new delhi': {
    name: 'New Delhi',
    latitude: 28.6139,
    longitude: 77.209,
    formattedAddress: 'New Delhi, Delhi, India'
  },
  noida: {
    name: 'Noida',
    latitude: 28.5355,
    longitude: 77.391,
    formattedAddress: 'Noida, Uttar Pradesh, India'
  },
  'greater noida': {
    name: 'Greater Noida',
    latitude: 28.4744,
    longitude: 77.504,
    formattedAddress: 'Greater Noida, Uttar Pradesh, India'
  },
  gurugram: {
    name: 'Gurugram',
    latitude: 28.4595,
    longitude: 77.0266,
    formattedAddress: 'Gurugram, Haryana, India'
  },
  gurgaon: {
    name: 'Gurgaon',
    latitude: 28.4595,
    longitude: 77.0266,
    formattedAddress: 'Gurugram, Haryana, India'
  },
  ghaziabad: {
    name: 'Ghaziabad',
    latitude: 28.6692,
    longitude: 77.4538,
    formattedAddress: 'Ghaziabad, Uttar Pradesh, India'
  },
  faridabad: {
    name: 'Faridabad',
    latitude: 28.4089,
    longitude: 77.3178,
    formattedAddress: 'Faridabad, Haryana, India'
  },
  meerut: {
    name: 'Meerut',
    latitude: 28.9845,
    longitude: 77.7064,
    formattedAddress: 'Meerut, Uttar Pradesh, India'
  },
  lucknow: {
    name: 'Lucknow',
    latitude: 26.8467,
    longitude: 80.9462,
    formattedAddress: 'Lucknow, Uttar Pradesh, India'
  },
  kanpur: {
    name: 'Kanpur',
    latitude: 26.4499,
    longitude: 80.3319,
    formattedAddress: 'Kanpur, Uttar Pradesh, India'
  },
  agra: {
    name: 'Agra',
    latitude: 27.1767,
    longitude: 78.0081,
    formattedAddress: 'Agra, Uttar Pradesh, India'
  },
  varanasi: {
    name: 'Varanasi',
    latitude: 25.3176,
    longitude: 82.9739,
    formattedAddress: 'Varanasi, Uttar Pradesh, India'
  },
  prayagraj: {
    name: 'Prayagraj',
    latitude: 25.4358,
    longitude: 81.8463,
    formattedAddress: 'Prayagraj, Uttar Pradesh, India'
  },
  allahabad: {
    name: 'Prayagraj',
    latitude: 25.4358,
    longitude: 81.8463,
    formattedAddress: 'Prayagraj, Uttar Pradesh, India'
  },
  patna: {
    name: 'Patna',
    latitude: 25.5941,
    longitude: 85.1376,
    formattedAddress: 'Patna, Bihar, India'
  },
  gaya: {
    name: 'Gaya',
    latitude: 24.7914,
    longitude: 85.0002,
    formattedAddress: 'Gaya, Bihar, India'
  },
  kolkata: {
    name: 'Kolkata',
    latitude: 22.5726,
    longitude: 88.3639,
    formattedAddress: 'Kolkata, West Bengal, India'
  },
  howrah: {
    name: 'Howrah',
    latitude: 22.5958,
    longitude: 88.2636,
    formattedAddress: 'Howrah, West Bengal, India'
  },
  mumbai: {
    name: 'Mumbai',
    latitude: 19.076,
    longitude: 72.8777,
    formattedAddress: 'Mumbai, Maharashtra, India'
  },
  'navi mumbai': {
    name: 'Navi Mumbai',
    latitude: 19.033,
    longitude: 73.0297,
    formattedAddress: 'Navi Mumbai, Maharashtra, India'
  },
  pune: {
    name: 'Pune',
    latitude: 18.5204,
    longitude: 73.8567,
    formattedAddress: 'Pune, Maharashtra, India'
  },
  nagpur: {
    name: 'Nagpur',
    latitude: 21.1458,
    longitude: 79.0882,
    formattedAddress: 'Nagpur, Maharashtra, India'
  },
  ahmedabad: {
    name: 'Ahmedabad',
    latitude: 23.0225,
    longitude: 72.5714,
    formattedAddress: 'Ahmedabad, Gujarat, India'
  },
  surat: {
    name: 'Surat',
    latitude: 21.1702,
    longitude: 72.8311,
    formattedAddress: 'Surat, Gujarat, India'
  },
  jaipur: {
    name: 'Jaipur',
    latitude: 26.9124,
    longitude: 75.7873,
    formattedAddress: 'Jaipur, Rajasthan, India'
  },
  jodhpur: {
    name: 'Jodhpur',
    latitude: 26.2389,
    longitude: 73.0243,
    formattedAddress: 'Jodhpur, Rajasthan, India'
  },
  chandigarh: {
    name: 'Chandigarh',
    latitude: 30.7333,
    longitude: 76.7794,
    formattedAddress: 'Chandigarh, India'
  },
  ludhiana: {
    name: 'Ludhiana',
    latitude: 30.901,
    longitude: 75.8573,
    formattedAddress: 'Ludhiana, Punjab, India'
  },
  amritsar: {
    name: 'Amritsar',
    latitude: 31.634,
    longitude: 74.8723,
    formattedAddress: 'Amritsar, Punjab, India'
  },
  coimbatore: {
    name: 'Coimbatore',
    latitude: 11.0168,
    longitude: 76.9558,
    formattedAddress: 'Coimbatore, Tamil Nadu, India'
  },
  chennai: {
    name: 'Chennai',
    latitude: 13.0827,
    longitude: 80.2707,
    formattedAddress: 'Chennai, Tamil Nadu, India'
  },
  bengaluru: {
    name: 'Bengaluru',
    latitude: 12.9716,
    longitude: 77.5946,
    formattedAddress: 'Bengaluru, Karnataka, India'
  },
  bangalore: {
    name: 'Bengaluru',
    latitude: 12.9716,
    longitude: 77.5946,
    formattedAddress: 'Bengaluru, Karnataka, India'
  },
  hyderabad: {
    name: 'Hyderabad',
    latitude: 17.385,
    longitude: 78.4867,
    formattedAddress: 'Hyderabad, Telangana, India'
  },
  bhopal: {
    name: 'Bhopal',
    latitude: 23.2599,
    longitude: 77.4126,
    formattedAddress: 'Bhopal, Madhya Pradesh, India'
  },
  indore: {
    name: 'Indore',
    latitude: 22.7196,
    longitude: 75.8577,
    formattedAddress: 'Indore, Madhya Pradesh, India'
  },
  raipur: {
    name: 'Raipur',
    latitude: 21.2514,
    longitude: 81.6296,
    formattedAddress: 'Raipur, Chhattisgarh, India'
  },
  ranchi: {
    name: 'Ranchi',
    latitude: 23.3441,
    longitude: 85.3096,
    formattedAddress: 'Ranchi, Jharkhand, India'
  },
  dehradun: {
    name: 'Dehradun',
    latitude: 30.3165,
    longitude: 78.0322,
    formattedAddress: 'Dehradun, Uttarakhand, India'
  },
  srinagar: {
    name: 'Srinagar',
    latitude: 34.0837,
    longitude: 74.7973,
    formattedAddress: 'Srinagar, Jammu and Kashmir, India'
  }
};

/**
 * Look up a city in the built-in coordinate table.
 *
 * @param {string} cityName
 * @returns {Object|null}
 */
export function lookupBuiltinCity(cityName) {
  if (!cityName || typeof cityName !== 'string') return null;
  const key = cityName.trim().toLowerCase();
  return BUILTIN_CITIES[key] || null;
}
