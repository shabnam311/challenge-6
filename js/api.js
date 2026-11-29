import { DEFAULT_AIR, GEMINI_MODEL, BANDS } from './constants.js';
import { bandIndex, getStorage } from './state.js';

/**
 * Ask server Express API endpoint.
 */
async function askServer({ question, aqi, pm25, city, profile, lang }) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10000);

  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctl.signal,
      body: JSON.stringify({ question, aqi, pm25, city, profile, lang })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return String(data.answer || '').slice(0, 2000);
  } finally {
    clearTimeout(timer);
  }
}

function buildClientPrompt(city, aqi, pm25, profile) {
  const hasSens = Boolean(profile?.kids || profile?.elders || profile?.preg || profile?.cond);
  const contextStr = `Location: ${city} | AQI: ${aqi} | PM2.5: ${pm25 ?? 'N/A'} | Sensitive: ${hasSens ? 'Yes' : 'No'}`;
  return `You are Clear Day, an authoritative urban air quality advisor. Answer in 2-3 sentences grounded in the context data. Always conclude with: "This is general guidance, not medical advice." Context: ${contextStr}`;
}

/**
 * Direct Google Generative Language REST call using browser key for static hosting.
 */
async function askClientGemini({ question, aqi, pm25, city, profile }) {
  const clientKey = getStorage('clear_day_gemini_key');
  if (!clientKey || !navigator.onLine) return null;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  const sysPrompt = buildClientPrompt(city, aqi, pm25, profile);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': clientKey
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: question }] }],
      systemInstruction: { parts: [{ text: sysPrompt }] },
      generationConfig: { temperature: 0.3, maxOutputTokens: 250 }
    })
  });

  if (!res.ok) return null;
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? text.trim().slice(0, 2000) : null;
}

/**
 * Rule-based offline Q&A engine with zero external dependencies.
 */
function askLocal({ question, aqi, place }) {
  const s = question.toLowerCase();
  const lvl = bandIndex(aqi);
  let answer = `Current AQI in ${place} is ${aqi} (${BANDS[lvl].name}).`;

  if (/(preg|expecting|maternity|unborn)/.test(s)) {
    answer =
      lvl >= 2
        ? `Fine PM2.5 crosses into maternal circulation. With AQI ${aqi}, stay indoors in a filtered room and wear a fitted N95 respirator if leaving home.`
        : `AQI ${aqi} is manageable, but avoid heavy traffic corridors during peak inversion hours.`;
  } else if (/(asthma|copd|bronchitis|heart|breath|wheez)/.test(s)) {
    answer =
      lvl >= 2
        ? `With high smog (AQI ${aqi}), keep reliever inhalers accessible, run indoor filtration continuously, and strictly avoid morning outdoor exertion.`
        : 'Keep standard medications on hand and monitor symptoms closely.';
  } else if (/(child|kid|school|play|baby)/.test(s)) {
    answer =
      lvl >= 2
        ? `With AQI ${aqi}, keep outdoor play short or move it indoors. If your child goes out, choose midday and a well-fitted N95 or FFP2 mask made for small faces.`
        : `AQI ${aqi} is fine for most children. Watch for coughing or wheezing and ease off if it starts.`;
  } else if (/(mask|n95|ffp2|kn95|cloth)/.test(s)) {
    answer =
      'For smog, a well-fitted N95, FFP2 or KN95 mask filters most fine particles. Cloth and surgical masks do little. Check for gaps around the nose and cheeks.';
  } else if (/(purifier|filter|hepa|box-fan)/.test(s)) {
    answer =
      'Pick a purifier with a HEPA filter or build a low-cost DIY box-fan cleaner. Run it in the bedroom with doors closed and replace filters on schedule.';
  } else if (/(exercise|run|walk|jog|gym|cycling)/.test(s)) {
    answer =
      lvl >= 2
        ? `AQI is ${aqi}. Move your workout indoors today. If you must go out, choose midday (12–4 pm) and keep it light.`
        : `AQI is ${aqi}. Outdoor exercise is reasonable. Choose quieter residential streets.`;
  } else if (/(commute|traffic|metro|bus|car)/.test(s)) {
    answer =
      'Switching to electric metro or train avoids trapped road-level particulate plumes and cuts weekly transport emissions significantly.';
  }

  return `${answer} This is general guidance, not medical advice.`;
}

/**
 * Strategy-driven Q&A dispatcher.
 */
export async function askQuestionService({ question, aqiData, profile, lang }) {
  const aqi = aqiData.aqi;
  const pm25 = aqiData.pm25;
  const city = aqiData.place || profile.city;

  try {
    return await askServer({ question, aqi, pm25, city, profile, lang });
  } catch {
    try {
      const clientResult = await askClientGemini({ question, aqi, pm25, city, profile });
      if (clientResult) return clientResult;
    } catch {
      // Fall through to deterministic engine
    }
    return askLocal({ question, aqi, place: city });
  }
}

/**
 * Fetch plan from backend API.
 */
export async function fetchPlanApi({ profile, lang, signal }) {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ city: profile.city, profile, lang, useAi: true })
  });

  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const err = new Error(`HTTP ${res.status}`);
    err.code = errJson?.error?.code;
    throw err;
  }

  return await res.json();
}

/**
 * Direct client-side air lookup via Open-Meteo for static hosting fallbacks.
 */
export async function fetchAirOpenMeteo(cityName) {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(
    cityName
  )}`;
  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) return null;

  const geoData = await geoRes.json();
  if (!geoData.results || geoData.results.length === 0) return null;

  const first = geoData.results[0];
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${first.latitude}&longitude=${first.longitude}&current=us_aqi,pm2_5,pm10`;
  const aqRes = await fetch(aqUrl);
  if (!aqRes.ok) return null;

  const aqData = await aqRes.json();
  return {
    aqi: Math.round(aqData.current?.us_aqi || DEFAULT_AIR.aqi),
    pm25: aqData.current?.pm2_5 ? Math.round(aqData.current.pm2_5 * 10) / 10 : DEFAULT_AIR.pm25,
    pm10: aqData.current?.pm10 ? Math.round(aqData.current.pm10 * 10) / 10 : DEFAULT_AIR.pm10,
    place: [first.name, first.admin1, first.country].filter(Boolean).join(', '),
    sample: false,
    source: 'open-meteo-client'
  };
}
