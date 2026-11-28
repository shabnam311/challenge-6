/**
 * Clear Day - Client Application
 * Modular ES script with zero innerHTML, strict CSP compliance, and resilient offline execution.
 */

const BANDS = [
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

const CO2_FACTORS = { car: 0.17, bike: 0.07, auto: 0.09, bus: 0.08, metro: 0.03, walk: 0 };
const MODE_NAMES = {
  car: 'car',
  bike: 'motorbike',
  auto: 'auto-rickshaw',
  bus: 'bus',
  metro: 'metro',
  walk: 'walking or cycling'
};

const $ = (id) => document.getElementById(id);

let state = {
  aqi: null,
  profile: null,
  lang: 'en',
  translations: {}
};

let currentPlanAbortController = null;

function make(tag, text, cls) {
  const el = document.createElement(tag);
  if (text != null) {
    el.textContent = text;
  }
  if (cls) {
    el.className = cls;
  }
  return el;
}

function bandIndex(val) {
  const num = Number(val) || 0;
  const idx = BANDS.findIndex((b) => num <= b.max);
  return idx === -1 ? BANDS.length - 1 : idx;
}

function clamp(n, a, b) {
  return Math.min(b, Math.max(a, n));
}

function isSensitive(p) {
  return Boolean(p && (p.kids || p.elders || p.preg || p.cond));
}

/* ---------- Local Storage Preferences ---------- */
function getStorage(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function setStorage(key, val) {
  try {
    localStorage.setItem(key, val);
  } catch {
    // Ignore storage failure in private browsing mode
  }
}

/* ---------- i18n Translation Loader ---------- */
async function loadTranslations(lang) {
  try {
    const res = await fetch(`./i18n/${lang}.json`);
    if (res.ok) {
      state.translations = await res.json();
      applyTranslations(state.translations);
    }
  } catch {
    // Fall back to existing DOM text
  }
}

function applyTranslations(t) {
  document.documentElement.lang = state.lang;
  if (t.heroTitle) $('hero-heading').textContent = t.heroTitle;
  if (t.heroDesc) $('hero-desc').textContent = t.heroDesc;
  if (t.cityHint) $('cityHint').textContent = t.cityHint;
  if (t.householdLegend) $('householdLegend').textContent = t.householdLegend;
  if (t.kidsLabel) $('labelKids').textContent = t.kidsLabel;
  if (t.eldersLabel) $('labelElders').textContent = t.eldersLabel;
  if (t.pregLabel) $('labelPreg').textContent = t.pregLabel;
  if (t.condLabel) $('labelCond').textContent = t.condLabel;
  if (t.commuteLabel) $('labelMode').textContent = t.commuteLabel;
  if (t.kmLabel) $('labelKm').textContent = t.kmLabel;
  if (t.fuelLabel) $('labelFuel').textContent = t.fuelLabel;
  if (t.purifierLabel) $('labelPurifier').textContent = t.purifierLabel;
  if (t.buildPlan && !$('go').disabled) $('go').textContent = t.buildPlan;
  if (t.emptyPrompt) $('empty').textContent = t.emptyPrompt;
  if (t.dayTitle) $('h-day').textContent = t.dayTitle;
  if (t.daySub) $('sub-day').textContent = t.daySub;
  if (t.indoorTitle) $('h-in').textContent = t.indoorTitle;
  if (t.indoorSub) $('sub-in').textContent = t.indoorSub;
  if (t.swapsTitle) $('h-sw').textContent = t.swapsTitle;
  if (t.swapsSub) $('sub-sw').textContent = t.swapsSub;
  if (t.askTitle) $('h-ask').textContent = t.askTitle;
  if (t.askHint) $('hint-q').textContent = t.askHint;
  if (t.askBtn) $('askBtn').textContent = t.askBtn;
  if (t.disclaimer) $('disclaimer-text').textContent = t.disclaimer;
  if (t.footer) $('footer-text').textContent = t.footer;
  if (t.shareBtn) $('shareBtn').textContent = '📋 ' + t.shareBtn;
}

/* ---------- Offline Rule-Based Fallback Engine ---------- */
function localExposureLine(pm25) {
  if (pm25 == null) return '';
  const c = Number(pm25) / 22;
  const plural = c >= 1.5 ? 'cigarettes' : 'cigarette';
  return `Breathing today’s fine-particle level all day is roughly like smoking ${c.toFixed(1)} ${plural} (rule-of-thumb estimate)`;
}

function localDayPlan(aqi, p) {
  const lvl = clamp(bandIndex(aqi) + (isSensitive(p) ? 1 : 0), 0, 5);
  return [
    {
      title: 'Early morning',
      time: '5–9 am',
      text:
        lvl >= 2
          ? 'Smog is often heaviest now because cold air traps pollutants near the ground. Keep windows shut. Do indoor stretching instead of a park walk.'
          : 'A fine time for a walk, though air is usually best after the sun is up.'
    },
    {
      title: 'School and commute',
      time: '8–10 am',
      text:
        lvl >= 3
          ? 'Send children in a well-fitted N95 or FFP2 mask for the walk or ride. Ordinary cloth and surgical masks filter little of the fine particles.'
          : lvl === 2
            ? 'Keep outdoor time short and choose back roads over main roads.'
            : 'Normal routine.'
    },
    {
      title: 'Midday',
      time: '12–4 pm',
      text:
        lvl >= 2
          ? 'Usually the cleanest window. Open windows for 10–15 minutes to refresh the air, then close them. Schedule errands and play here.'
          : 'Great for outdoor play and exercise.'
    },
    {
      title: 'Evening',
      time: 'after 5 pm',
      text:
        lvl >= 2
          ? 'Air worsens again as it cools. Skip outdoor workouts. Avoid busy roads and smoky street-side cooking.'
          : 'Good for a stroll. Check the reading before a long run.'
    },
    {
      title: 'Night',
      time: 'bedtime',
      text: p.purifier
        ? 'Run the purifier in the bedroom with the door closed. Use medium speed so it stays quiet.'
        : 'Keep the bedroom closed. Consider a purifier or a DIY box-fan filter (see below) for the room where you sleep.'
    }
  ];
}

function localIndoorTips(aqi, p) {
  const t = [];
  t.push({
    title: 'Close windows during peak smog, ventilate at the cleanest hour',
    why: 'Outdoor particles drift in through gaps. A short midday airing swaps stale indoor air without letting much smog in.',
    impact:
      'Can cut indoor fine-particle levels by roughly a third to a half compared with leaving windows open all day.'
  });
  if (!p.purifier) {
    t.push({
      title: 'Build a low-cost box-fan filter',
      why: 'Tape a MERV-13 or HEPA filter to the front of a standard box fan. Researchers report it cleans room air close to commercial purifiers at a fraction of the price.',
      impact:
        'Typically about ₹2,000 to build. Place it in the bedroom or the room where the family spends most time.'
    });
  } else {
    t.push({
      title: 'Get the most from your purifier',
      why: 'Keep it away from walls, run it on a higher setting when the AQI is above 150, and replace filters on schedule. A clogged filter cleans very little.',
      impact:
        'A correctly sized purifier can reduce indoor PM2.5 by well over half in a closed room.'
    });
  }
  t.push({
    title: 'Stop making indoor smoke',
    why: 'Skip incense, mosquito coils and candles on bad days. Use the kitchen chimney or open a small window while cooking, and mop rather than dry-sweep.',
    impact: 'Indoor sources can add as much fine particulate as a heavy-traffic street.'
  });
  if (p.fuel === 'biomass') {
    t.push({
      title: 'Switch cooking from wood or coal to LPG or induction',
      why: 'Biomass stoves are one of the largest sources of household particles, and women and children breathe most of it.',
      impact: 'Often the single biggest cut in your family’s daily exposure.'
    });
  }
  if (isSensitive(p)) {
    t.push({
      title: 'Keep a ‘clean room’ for sensitive family members',
      why: 'Choose one room, seal gaps, run a purifier and keep it free of smoke and dust.',
      impact: 'Gives children, elders or anyone with asthma a reliable safe space.'
    });
  }
  t.push({
    title: 'Plants help your mood, not your air',
    why: 'Houseplants remove very little pollution at normal room sizes, so don’t rely on them. Filtration and source control work far better.',
    impact: 'Save your money for a filter.'
  });
  return t;
}

function localSwapTips(aqi, p) {
  const km = Math.max(0, Number(p.km) || 0);
  const wk = km * 2 * 5;
  const t = [];
  const cur = CO2_FACTORS[p.mode] || 0;
  const currentLabel = MODE_NAMES[p.mode] || p.mode;

  [
    ['metro', 'the metro'],
    ['bus', 'the bus'],
    ['walk', 'walking or cycling']
  ].forEach(([m, label]) => {
    if (m === p.mode) return;
    if (m === 'walk' && km > 5) return;
    const save = (cur - CO2_FACTORS[m]) * wk;
    if (save > 0.4) {
      t.push({
        title: `Switch some ${currentLabel} trips to ${label}`,
        why: 'Fewer petrol and diesel vehicles on the road means less exhaust at street level, which is where your children walk.',
        impact: `About ${save.toFixed(1)} kg CO₂ less per week on your ${km} km commute (rounded estimate).`
      });
    }
  });

  if (p.mode === 'car' || p.mode === 'bike') {
    t.push({
      title: 'Share rides and combine errands',
      why: 'One full car replaces several half-empty ones, and a single longer trip emits less than several cold starts.',
      impact: 'Carpooling with one other person halves your per-person commute emissions.'
    });
  }
  t.push({
    title: 'Never burn leaves, garbage or plastic',
    why: 'Open burning releases fine particles and toxic gases at ground level in your own neighbourhood.',
    impact: 'A single backyard fire can raise nearby PM2.5 several times over for hours.'
  });
  t.push({
    title: 'Use layers and a blanket instead of coal or wood heaters',
    why: 'Winter heating with solid fuel is a major source of evening smog. Warm clothing and an electric heater cost less pollution.',
    impact: 'Keeps both your home and the street cleaner after dark.'
  });
  if (p.fuel === 'lpg') {
    t.push({
      title: 'Try induction for one meal a day',
      why: 'Cooking on an induction hob adds no combustion gases in your kitchen.',
      impact:
        'Cuts kitchen nitrogen dioxide and is cheaper to run where electricity is clean or subsidised.'
    });
  }
  return t;
}

/* ---------- Rendering Logic (Zero innerHTML) ---------- */
function renderTipsList(listEl, items) {
  listEl.replaceChildren();
  items.forEach((x) => {
    const li = make('li', null, 'tip');
    const strong = make('strong', x.title || x.t);
    const why = make('div', x.why || x.w, 'why');
    const imp = make('div', x.impact || x.i, 'imp');
    li.append(strong, why, imp);
    listEl.append(li);
  });
}

function renderPlan(planData, p) {
  const reading = planData.reading;
  const aqiVal = reading.aqi;
  const bIdx = bandIndex(aqiVal);
  const band = BANDS[bIdx];

  document.body.dataset.band = String(bIdx);
  $('aqi').textContent = String(aqiVal);
  $('band').textContent = `US AQI · ${band.name}`;
  $('pin').style.left = `${clamp((aqiVal / 500) * 100, 1, 98)}%`;
  $('where').textContent = reading.place || p.city;
  $('sample').hidden = !reading.sample;

  const stats = $('stats');
  stats.replaceChildren();

  const pm25Text = reading.pm25 != null ? `${Math.round(reading.pm25)} µg/m³` : '–';
  const pm10Text = reading.pm10 != null ? `${Math.round(reading.pm10)} µg/m³` : '–';

  const s1 = make('span', null, 'stat');
  s1.append('PM2.5 ', make('b', pm25Text));
  const s2 = make('span', null, 'stat');
  s2.append('PM10 ', make('b', pm10Text));
  stats.append(s1, s2);

  const sensitiveNotice = isSensitive(p)
    ? ' Your household includes sensitive members, so we use stricter advice.'
    : '';
  $('verdict').textContent =
    planData.band?.verdict || `${band.msg}${sensitiveNotice} ${localExposureLine(reading.pm25)}`;

  // Render Day Slots
  const dayContainer = $('day');
  dayContainer.replaceChildren();
  const daySlots = planData.day || localDayPlan(aqiVal, p);
  daySlots.forEach((slot) => {
    const slotEl = make('div', null, 'slot');
    const h3 = make('h3', slot.title);
    h3.append(make('time', slot.time));
    const pEl = make('p', slot.text || slot.advice);
    slotEl.append(h3, pEl);
    dayContainer.append(slotEl);
  });

  // Render Indoor & Swaps
  renderTipsList($('indoor'), planData.indoor || localIndoorTips(aqiVal, p));
  renderTipsList($('swaps'), planData.swaps || localSwapTips(aqiVal, p));

  // Update Google Calendar URL
  const calLink = $('calendarLink');
  const cityParam = encodeURIComponent(reading.place || p.city);
  fetch(`/api/calendar-link?city=${cityParam}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && data.url) {
        calLink.setAttribute('href', data.url);
      }
    })
    .catch(() => {
      calLink.setAttribute(
        'href',
        `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
          `Check Air Quality in ${p.city}`
        )}`
      );
    });

  // Update exposure reduction comparison
  const reductionStat = $('exposureReductionStat');
  if (reductionStat) {
    reductionStat.textContent = p.purifier ? '~75% Less Exposure' : '~65% Less Exposure';
  }

  // Persist plan in localStorage for full offline availability
  setStorage(
    'clear_day_last_plan',
    JSON.stringify({
      plan: planData,
      profile: p,
      savedAt: Date.now()
    })
  );

  $('empty').hidden = true;
  $('reading').hidden = false;
  $('plan').hidden = false;

  // Move focus accessible to main results heading
  $('main').focus({ preventScroll: false });
}

/* ---------- Community Share & WhatsApp Bulletin Features ---------- */
function sharePlan() {
  if (!state.aqi || !state.profile) return;
  const a = state.aqi;
  const b = BANDS[bandIndex(a.aqi)];
  const textSummary = [
    `Clear Day Air Advisory for ${a.place || state.profile.city}:`,
    `Current Air Quality: US AQI ${a.aqi} (${b.name}) | PM2.5: ${a.pm25 ? Math.round(a.pm25) : 'N/A'} µg/m³`,
    ``,
    `Key Household Action:`,
    `- Keep windows shut during dawn/dusk peaks; ventilate briefly midday.`,
    `- High risk groups wear fitted N95/FFP2 outdoors.`,
    `- Run indoor purifiers or DIY box-fan filters in sleeping areas.`,
    ``,
    `Calculated Impact:`,
    `${localExposureLine(a.pm25)}`,
    ``,
    `Plan generated by Clear Day Urban Assistant (https://clearday.app)`
  ].join('\n');

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textSummary).then(() => {
      const toast = $('shareToast');
      toast.hidden = false;
      toast.textContent = state.translations.copiedToast || 'Plan copied to clipboard!';
      setTimeout(() => {
        toast.hidden = true;
      }, 3500);
    });
  }
}

function shareRwaBulletin() {
  if (!state.aqi || !state.profile) return;
  const a = state.aqi;
  const b = BANDS[bandIndex(a.aqi)];
  const text = [
    `📢 *COMMUNITY AIR ADVISORY: ${a.place || state.profile.city}*`,
    `📅 *Date:* ${new Date().toLocaleDateString()} | *AQI:* ${a.aqi} (${b.name}) | *PM2.5:* ${a.pm25 ? Math.round(a.pm25) : 'N/A'} µg/m³`,
    ``,
    `⚠️ *Health Advisory:* ${b.msg}`,
    ``,
    `🏫 *School & Child Precautions:*`,
    `• Keep morning outdoor activities indoors; schedule outdoor recess for midday (12–4 pm).`,
    `• Anti-Idling: Request drivers turn off engines during school drop-off and pick-up zones.`,
    ``,
    `🏘️ *Neighborhood & RWA Actions:*`,
    `• Zero Open Burning: Report and prevent any garbage, plastic, or dry leaf burning.`,
    `• Commute Swaps: Coordinate carpools or opt for metro/bus transit.`,
    `• Clean Indoor Air: Keep windows sealed during morning and evening cold inversions.`,
    ``,
    `🔗 *Personalized Family Routine:* https://clearday.app`
  ].join('\n');

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      const toast = $('shareToast');
      toast.hidden = false;
      toast.textContent = 'WhatsApp community bulletin copied!';
      setTimeout(() => {
        toast.hidden = true;
      }, 3500);
    });
  }
}

/* ---------- Form Read & Submit ---------- */
function readProfile(f) {
  const g = (n) => f.elements[n];
  return {
    city: g('city').value.trim(),
    kids: Boolean(g('kids').checked),
    elders: Boolean(g('elders').checked),
    preg: Boolean(g('preg').checked),
    cond: Boolean(g('cond').checked),
    mode: g('mode').value,
    km: clamp(Number(g('km').value) || 0, 0, 200),
    fuel: g('fuel').value,
    purifier: Boolean(g('purifier').checked)
  };
}

async function handleProfileSubmit(e) {
  e.preventDefault();
  const profile = readProfile(e.target);
  $('cityErr').textContent = '';

  if (profile.city.length < 2) {
    $('cityErr').textContent = 'Enter a city name with at least 2 letters.';
    $('city').focus();
    return;
  }

  const btn = $('go');
  const box = $('status');
  btn.disabled = true;
  btn.textContent = state.translations.buildingPlan || 'Checking the air…';
  box.setAttribute('aria-busy', 'true');

  if (currentPlanAbortController) {
    currentPlanAbortController.abort();
  }
  currentPlanAbortController = new AbortController();

  try {
    const res = await fetch('/api/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: currentPlanAbortController.signal,
      body: JSON.stringify({
        city: profile.city,
        profile,
        lang: state.lang,
        useAi: true
      })
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      if (errJson?.error?.code === 'CITY_NOT_FOUND') {
        $('cityErr').textContent =
          'We couldn’t find that city. Check the spelling or try a nearby larger city.';
        $('city').focus();
        return;
      }
      throw new Error(`HTTP ${res.status}`);
    }

    // Hide offline notice on successful live fetch
    const notice = $('offlineNotice');
    if (notice) notice.hidden = true;

    const planData = await res.json();
    state.aqi = planData.reading;
    state.profile = profile;
    renderPlan(planData, profile);
  } catch (err) {
    if (err.name === 'AbortError') return;

    // Resilient fallback for static hosting (GitHub Pages) or offline:
    // If online on a static host, fetch directly from Open-Meteo
    if (navigator.onLine) {
      try {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(
          profile.city
        )}`;
        const geoRes = await fetch(geoUrl);
        if (geoRes.ok) {
          const geoData = await geoRes.json();
          if (geoData.results && geoData.results.length > 0) {
            const first = geoData.results[0];
            const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${first.latitude}&longitude=${first.longitude}&current=us_aqi,pm2_5,pm10`;
            const aqRes = await fetch(aqUrl);
            if (aqRes.ok) {
              const aqData = await aqRes.json();
              const liveReading = {
                aqi: Math.round(aqData.current?.us_aqi || 268),
                pm25: aqData.current?.pm2_5 ? Math.round(aqData.current.pm2_5 * 10) / 10 : 128,
                pm10: aqData.current?.pm10 ? Math.round(aqData.current.pm10 * 10) / 10 : 210,
                place: [first.name, first.admin1, first.country].filter(Boolean).join(', '),
                sample: false,
                source: 'open-meteo-client'
              };
              state.aqi = liveReading;
              state.profile = profile;
              renderPlan({ reading: liveReading }, profile);
              return;
            }
          }
        }
      } catch {
        // Fall through to offline cache or sample
      }
    }

    // Resilient offline fallback: first try saved last plan
    const cached = getStorage('clear_day_last_plan');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed?.plan && parsed?.profile) {
          state.aqi = parsed.plan.reading;
          state.profile = parsed.profile;
          const notice = $('offlineNotice');
          if (notice) {
            const timeStr = new Date(parsed.savedAt || Date.now()).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            });
            notice.textContent = `Offline mode: Displaying last saved plan from ${timeStr}. Reconnect for live telemetry.`;
            notice.hidden = false;
          }
          renderPlan(parsed.plan, parsed.profile);
          return;
        }
      } catch {
        // Fallback to deterministic sample
      }
    }

    // Otherwise render high-smog baseline estimate
    const notice = $('offlineNotice');
    if (notice) {
      notice.textContent =
        'Offline mode: Network unavailable. Displaying local winter smog baseline estimate.';
      notice.hidden = false;
    }
    const sampleReading = {
      aqi: 268,
      pm25: 128,
      pm10: 210,
      place: `${profile.city} (offline estimate)`,
      sample: true
    };
    state.aqi = sampleReading;
    state.profile = profile;
    renderPlan({ reading: sampleReading }, profile);
  } finally {
    btn.disabled = false;
    btn.textContent = state.translations.buildPlan || 'Build my plan';
    box.setAttribute('aria-busy', 'false');
  }
}

/* ---------- Natural Language Q&A ---------- */
async function handleAskQuestion() {
  const qInput = $('q');
  const q = qInput.value.trim();
  const out = $('ans');
  if (!q || !state.aqi) return;

  out.hidden = false;
  out.textContent = 'Thinking…';

  try {
    const ctl = new AbortController();
    const timeoutId = setTimeout(() => ctl.abort(), 10000);

    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctl.signal,
      body: JSON.stringify({
        question: q,
        aqi: state.aqi.aqi,
        pm25: state.aqi.pm25,
        city: state.aqi.place || state.profile.city,
        profile: state.profile,
        lang: state.lang
      })
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    out.textContent = String(data.answer || '').slice(0, 2000);
  } catch {
    // Dual-Architecture Fallback:
    // 1. If running on static host (GitHub Pages) and user has configured a Gemini API key in localStorage
    const clientKey = getStorage('clear_day_gemini_key');
    if (clientKey && navigator.onLine) {
      try {
        const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          clientKey
        )}`;
        const contextStr = `Location: ${state.aqi.place || state.profile?.city || 'Local area'} | Current AQI: ${state.aqi.aqi} | PM2.5: ${state.aqi.pm25 || 'N/A'} | Household: Kids=${state.profile?.kids ? 'Yes' : 'No'}, Elders=${state.profile?.elders ? 'Yes' : 'No'}, Pregnant=${state.profile?.preg ? 'Yes' : 'No'}, Respiratory/Heart=${state.profile?.cond ? 'Yes' : 'No'} | Commute: ${state.profile?.mode || 'N/A'}, ${state.profile?.km || 'N/A'} km | Fuel: ${state.profile?.fuel || 'N/A'}, Purifier: ${state.profile?.purifier ? 'Yes' : 'No'}`;
        const sysInstruction = `You are Clear Day, an authoritative urban air quality advisor. Answer in 2-3 sentences grounded in the context data. Always conclude health answers with: "This is general guidance, not medical advice." Context: ${contextStr}`;

        const gRes = await fetch(geminiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: q }] }],
            systemInstruction: { parts: [{ text: sysInstruction }] },
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 250
            }
          })
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const candidateText = gData.candidates?.[0]?.content?.parts?.[0]?.text;
          if (candidateText && candidateText.trim()) {
            out.textContent = candidateText.trim().slice(0, 2000);
            return;
          }
        }
      } catch {
        // Fall through to rich local reasoning engine
      }
    }

    // 2. Offline / Zero-Key Grounded Reasoning Engine
    const s = q.toLowerCase();
    const lvl = bandIndex(state.aqi.aqi);
    let fallback = `Current AQI in ${state.aqi.place || 'your area'} is ${state.aqi.aqi} (${BANDS[lvl].name}).`;
    if (/(preg|expecting|maternity|unborn)/.test(s)) {
      fallback =
        lvl >= 2
          ? `Fine PM2.5 crosses into maternal circulation. With AQI ${state.aqi.aqi}, stay indoors in a filtered room and wear a fitted N95 respirator if leaving home.`
          : `AQI ${state.aqi.aqi} is manageable, but avoid heavy traffic corridors during peak inversion hours.`;
    } else if (/(asthma|copd|bronchitis|heart|breath|wheez)/.test(s)) {
      fallback =
        lvl >= 2
          ? `With high smog (AQI ${state.aqi.aqi}), keep reliever inhalers accessible, run indoor filtration continuously, and strictly avoid morning outdoor exertion.`
          : `Keep standard medications on hand and monitor symptoms closely.`;
    } else if (/(child|kid|school|play|baby)/.test(s)) {
      fallback =
        lvl >= 2
          ? `With AQI ${state.aqi.aqi}, keep outdoor play short or move it indoors. If your child goes out, choose midday and a well-fitted N95 or FFP2 mask made for small faces.`
          : `AQI ${state.aqi.aqi} is fine for most children. Watch for coughing or wheezing and ease off if it starts.`;
    } else if (/(mask|n95|ffp2|kn95|cloth)/.test(s)) {
      fallback =
        'For smog, a well-fitted N95, FFP2 or KN95 mask filters most fine particles. Cloth and surgical masks do little. Check for gaps around the nose and cheeks.';
    } else if (/(purifier|filter|hepa|box-fan)/.test(s)) {
      fallback =
        'Pick a purifier with a HEPA filter or build a low-cost DIY box-fan cleaner. Run it in the bedroom with doors closed and replace filters on schedule.';
    } else if (/(exercise|run|walk|jog|gym|cycling)/.test(s)) {
      fallback =
        lvl >= 2
          ? `AQI is ${state.aqi.aqi}. Move your workout indoors today. If you must go out, choose midday (12–4 pm) and keep it light.`
          : `AQI is ${state.aqi.aqi}. Outdoor exercise is reasonable. Choose quieter residential streets.`;
    } else if (/(commute|traffic|metro|bus|car)/.test(s)) {
      fallback =
        'Switching to electric metro or train avoids trapped road-level particulate plumes and cuts weekly transport emissions significantly.';
    }
    out.textContent = `${fallback} This is general guidance, not medical advice.`;
  }
}

/* ---------- Initialization & Event Listeners ---------- */
function init() {
  // Load stored preferences
  const storedContrast = getStorage('clear_day_contrast', 'normal');
  if (storedContrast === 'high') {
    document.documentElement.dataset.contrast = 'high';
    $('contrast').setAttribute('aria-pressed', 'true');
  }

  const storedTextSize = getStorage('clear_day_text_size', 'normal');
  if (storedTextSize === 'larger') {
    document.documentElement.style.fontSize = '125%';
    $('textSize').setAttribute('aria-pressed', 'true');
  }

  const storedLang = getStorage('clear_day_lang', 'en');
  state.lang = storedLang;
  $('langSelect').value = storedLang;
  if (storedLang !== 'en') {
    loadTranslations(storedLang);
  }

  // Register Event Listeners
  $('profile').addEventListener('submit', handleProfileSubmit);
  $('askBtn').addEventListener('click', handleAskQuestion);
  $('shareBtn').addEventListener('click', sharePlan);
  $('rwaBtn')?.addEventListener('click', shareRwaBulletin);
  $('printBtn')?.addEventListener('click', () => window.print());

  const apiKeyBtn = $('apiKeyBtn');
  if (apiKeyBtn) {
    const existingKey = getStorage('clear_day_gemini_key');
    if (existingKey) {
      apiKeyBtn.textContent = 'AI Key: Active';
      apiKeyBtn.setAttribute('aria-pressed', 'true');
    }
    apiKeyBtn.addEventListener('click', () => {
      const current = getStorage('clear_day_gemini_key') || '';
      const entered = window.prompt(
        'Optional Google Gemini API Key for client-side live AI on GitHub Pages:\n(Leave empty to remove or use built-in offline reasoning)',
        current
      );
      if (entered !== null) {
        const trimmed = entered.trim();
        if (trimmed) {
          setStorage('clear_day_gemini_key', trimmed);
          apiKeyBtn.textContent = 'AI Key: Active';
          apiKeyBtn.setAttribute('aria-pressed', 'true');
        } else {
          try {
            window.localStorage?.removeItem('clear_day_gemini_key');
          } catch {
            // ignore
          }
          apiKeyBtn.textContent = 'AI Key';
          apiKeyBtn.setAttribute('aria-pressed', 'false');
        }
      }
    });
  }

  // Online / Offline connectivity status listeners
  window.addEventListener('offline', () => {
    const notice = $('offlineNotice');
    if (notice) {
      notice.textContent =
        'You are offline. Clear Day is using cached data and local rule-based models.';
      notice.hidden = false;
    }
  });

  window.addEventListener('online', () => {
    const notice = $('offlineNotice');
    if (notice) {
      notice.hidden = true;
    }
  });

  // Check initial offline status or load previously saved plan
  if (!navigator.onLine) {
    const notice = $('offlineNotice');
    if (notice) {
      notice.textContent =
        'You are offline. Showing cached routines and deterministic calculations.';
      notice.hidden = false;
    }
  }

  // Restore saved plan if exists and form is fresh
  const savedLastPlan = getStorage('clear_day_last_plan');
  if (savedLastPlan) {
    try {
      const parsed = JSON.parse(savedLastPlan);
      if (parsed?.plan && parsed?.profile) {
        // Pre-populate city field
        if (parsed.profile.city && !$('city').value) {
          $('city').value = parsed.profile.city;
        }
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  $('q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAskQuestion();
    }
  });

  $('contrast').addEventListener('click', (e) => {
    const isHigh = document.documentElement.dataset.contrast !== 'high';
    document.documentElement.dataset.contrast = isHigh ? 'high' : 'normal';
    setStorage('clear_day_contrast', isHigh ? 'high' : 'normal');
    e.currentTarget.setAttribute('aria-pressed', String(isHigh));
  });

  $('textSize').addEventListener('click', (e) => {
    const isLarge = document.documentElement.style.fontSize !== '125%';
    document.documentElement.style.fontSize = isLarge ? '125%' : '100%';
    setStorage('clear_day_text_size', isLarge ? 'larger' : 'normal');
    e.currentTarget.setAttribute('aria-pressed', String(isLarge));
  });

  $('langSelect').addEventListener('change', (e) => {
    const newLang = e.target.value;
    state.lang = newLang;
    setStorage('clear_day_lang', newLang);
    loadTranslations(newLang);
    if (state.profile && state.aqi) {
      // Re-fetch or re-render plan in new language
      $('go').click();
    }
  });

  // Register PWA Service Worker
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => {
        // Registered successfully
      })
      .catch(() => {
        // SW registration failed
      });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
