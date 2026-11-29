/**
 * Render Engine for Clear Day Client Application.
 * Zero innerHTML, accessible DOM nodes, and strict CSP compliance.
 */

import { byId, make, clearChildren } from './dom.js';
import { bandIndex, clamp, isSensitive, setStorage } from './state.js';
import { BANDS, CO2_FACTORS, MODE_NAMES } from './constants.js';

/**
 * Format rule-of-thumb cigarette exposure equivalence statement.
 *
 * @param {number|null} pm25 - Fine particulate concentration
 * @returns {string} Formatted exposure statement
 */
export function localExposureLine(pm25) {
  if (pm25 == null) return '';
  const count = Number(pm25) / 22;
  const plural = count >= 1.5 ? 'cigarettes' : 'cigarette';
  return `Breathing today’s fine-particle level all day is roughly like smoking ${count.toFixed(1)} ${plural} (rule-of-thumb estimate)`;
}

/**
 * Generate school and commute guidance based on AQI severity level.
 *
 * @param {number} lvl - AQI band severity level
 * @returns {string} Commute advice string
 */
function getCommuteSlotAdvice(lvl) {
  if (lvl >= 3) {
    return 'Send children in a well-fitted N95 or FFP2 mask for the walk or ride. Ordinary cloth and surgical masks filter little of the fine particles.';
  }
  if (lvl === 2) {
    return 'Keep outdoor time short and choose back roads over main roads.';
  }
  return 'Normal routine.';
}

/**
 * Build 5 time-slotted day plan recommendations.
 *
 * @param {number} aqi - US AQI numeric value
 * @param {Object} [p] - Household profile
 * @returns {Array<{title: string, time: string, text: string}>}
 */
export function localDayPlan(aqi, p) {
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
      text: getCommuteSlotAdvice(lvl)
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
      text: p?.purifier
        ? 'Run the purifier in the bedroom with the door closed. Use medium speed so it stays quiet.'
        : 'Keep the bedroom closed. Consider a purifier or a DIY box-fan filter for the room where you sleep.'
    }
  ];
}

/**
 * Build indoor air cleaner and source control tips.
 *
 * @param {number} _aqi - US AQI numeric value
 * @param {Object} [p] - Household profile
 * @returns {Array<{title: string, why: string, impact: string}>}
 */
export function localIndoorTips(_aqi, p) {
  const tips = [
    {
      title: 'Close windows during peak smog, ventilate at the cleanest hour',
      why: 'Outdoor particles drift in through gaps. A short midday airing swaps stale indoor air without letting much smog in.',
      impact:
        'Can cut indoor fine-particle levels by roughly a third to a half compared with leaving windows open all day.'
    }
  ];

  if (!p?.purifier) {
    tips.push({
      title: 'Build a low-cost box-fan filter',
      why: 'Tape a MERV-13 or HEPA filter to the front of a standard box fan. Researchers report it cleans room air close to commercial purifiers at a fraction of the price.',
      impact:
        'Typically about ₹2,000 to build. Place it in the bedroom or the room where the family spends most time.'
    });
  } else {
    tips.push({
      title: 'Get the most from your purifier',
      why: 'Keep it away from walls, run it on a higher setting when the AQI is above 150, and replace filters on schedule. A clogged filter cleans very little.',
      impact:
        'A correctly sized purifier can reduce indoor PM2.5 by well over half in a closed room.'
    });
  }

  tips.push({
    title: 'Stop making indoor smoke',
    why: 'Skip incense, mosquito coils and candles on bad days. Use the kitchen chimney or open a small window while cooking, and mop rather than dry-sweep.',
    impact: 'Indoor sources can add as much fine particulate as a heavy-traffic street.'
  });

  if (p?.fuel === 'biomass') {
    tips.push({
      title: 'Switch cooking from wood or coal to LPG or induction',
      why: 'Biomass stoves are one of the largest sources of household particles, and women and children breathe most of it.',
      impact: 'Often the single biggest cut in your family’s daily exposure.'
    });
  }

  if (isSensitive(p)) {
    tips.push({
      title: 'Keep a ‘clean room’ for sensitive family members',
      why: 'Choose one room, seal gaps, run a purifier and keep it free of smoke and dust.',
      impact: 'Gives children, elders or anyone with asthma a reliable safe space.'
    });
  }

  tips.push({
    title: 'Plants help your mood, not your air',
    why: 'Houseplants remove very little pollution at normal room sizes, so don’t rely on them. Filtration and source control work far better.',
    impact: 'Save your money for a filter.'
  });

  return tips;
}

/**
 * Build commute mode substitution tips.
 *
 * @param {number} km
 * @param {number} totalWeeklyKm
 * @param {string} currentMode
 * @param {number} currentFactor
 * @param {string} currentLabel
 * @returns {Array<Object>}
 */
function buildCommuteSwapTips(km, totalWeeklyKm, currentMode, currentFactor, currentLabel) {
  const tips = [];
  const alternatives = [
    ['metro', 'the metro'],
    ['bus', 'the bus'],
    ['walk', 'walking or cycling']
  ];

  for (const [mode, label] of alternatives) {
    if (mode === currentMode) continue;
    if (mode === 'walk' && km > 5) continue;
    const saving = (currentFactor - (CO2_FACTORS[mode] || 0)) * totalWeeklyKm;
    if (saving > 0.4) {
      tips.push({
        title: `Switch some ${currentLabel} trips to ${label}`,
        why: 'Fewer petrol and diesel vehicles on the road means less exhaust at street level, which is where your children walk.',
        impact: `About ${saving.toFixed(1)} kg CO₂ less per week on your ${km} km commute (rounded estimate).`
      });
    }
  }
  return tips;
}

/**
 * Build behavioral and fuel swap tips.
 *
 * @param {string} currentMode
 * @param {string|undefined} fuel
 * @returns {Array<Object>}
 */
function buildNonCommuteSwaps(currentMode, fuel) {
  const tips = [];
  if (currentMode === 'car' || currentMode === 'bike') {
    tips.push({
      title: 'Share rides and combine errands',
      why: 'One full car replaces several half-empty ones, and a single longer trip emits less than several cold starts.',
      impact: 'Carpooling with one other person halves your per-person commute emissions.'
    });
  }

  tips.push(
    {
      title: 'Never burn leaves, garbage or plastic',
      why: 'Open burning releases fine particles and toxic gases at ground level in your own neighbourhood.',
      impact: 'A single backyard fire can raise nearby PM2.5 several times over for hours.'
    },
    {
      title: 'Use layers and a blanket instead of coal or wood heaters',
      why: 'Winter heating with solid fuel is a major source of evening smog. Warm clothing and an electric heater cost less pollution.',
      impact: 'Keeps both your home and the street cleaner after dark.'
    }
  );

  if (fuel === 'lpg') {
    tips.push({
      title: 'Try induction for one meal a day',
      why: 'Cooking on an induction hob adds no combustion gases in your kitchen.',
      impact:
        'Cuts kitchen nitrogen dioxide and is cheaper to run where electricity is clean or subsidised.'
    });
  }
  return tips;
}

/**
 * Generate emission reduction swaps with calculated savings.
 *
 * @param {number} _aqi - US AQI numeric value
 * @param {Object} [p] - Household profile
 * @returns {Array<Object>}
 */
export function localSwapTips(_aqi, p) {
  const km = Math.max(0, Number(p?.km) || 0);
  const totalWeeklyKm = km * 2 * 5;
  const currentMode = p?.mode || 'car';
  const currentFactor = CO2_FACTORS[currentMode] || 0;
  const currentLabel = MODE_NAMES[currentMode] || currentMode;

  const commuteTips = buildCommuteSwapTips(
    km,
    totalWeeklyKm,
    currentMode,
    currentFactor,
    currentLabel
  );
  const otherTips = buildNonCommuteSwaps(currentMode, p?.fuel);

  return [...commuteTips, ...otherTips];
}

/**
 * Render structured list of tips into a target container without innerHTML.
 *
 * @param {HTMLElement} listEl
 * @param {Array<Object>} items
 */
export function renderTipsList(listEl, items) {
  clearChildren(listEl);
  for (const x of items) {
    const li = make('li', null, 'tip');
    const strong = make('strong', x.title || x.t);
    const why = make('div', x.why || x.w, 'why');
    const imp = make('div', x.impact || x.i, 'imp');
    li.append(strong, why, imp);
    listEl.append(li);
  }
}

/**
 * Render header telemetry and dial gauge.
 *
 * @param {Object} reading
 * @param {Object} p
 * @param {Object} band
 */
function renderReadingHeader(reading, p, band) {
  const aqiVal = reading.aqi;
  const bIdx = bandIndex(aqiVal);

  document.body.dataset.band = String(bIdx);
  byId('aqi').textContent = String(aqiVal);
  byId('band').textContent = `US AQI · ${band.name}`;
  byId('pin').style.left = `${clamp((aqiVal / 500) * 100, 1, 98)}%`;
  byId('where').textContent = reading.place || p.city;
  byId('sample').hidden = !reading.sample;

  const stats = byId('stats');
  clearChildren(stats);
  const pm25Text = reading.pm25 != null ? `${Math.round(reading.pm25)} µg/m³` : '–';
  const pm10Text = reading.pm10 != null ? `${Math.round(reading.pm10)} µg/m³` : '–';

  const s1 = make('span', null, 'stat');
  s1.append('PM2.5 ', make('b', pm25Text));
  const s2 = make('span', null, 'stat');
  s2.append('PM10 ', make('b', pm10Text));
  stats.append(s1, s2);
}

/**
 * Render daily time slot cards.
 *
 * @param {HTMLElement} dayContainer
 * @param {Array<Object>} daySlots
 */
function renderDaySlots(dayContainer, daySlots) {
  clearChildren(dayContainer);
  for (const slot of daySlots) {
    const slotEl = make('div', null, 'slot');
    const h3 = make('h3', slot.title);
    h3.append(make('time', slot.time));
    const pEl = make('p', slot.text || slot.advice);
    slotEl.append(h3, pEl);
    dayContainer.append(slotEl);
  }
}

/**
 * Update auxiliary controls (calendar button, reduction stat card, localStorage).
 *
 * @param {Object} planData
 * @param {Object} p
 */
function updateAuxiliaryControls(planData, p) {
  const calLink = byId('calendarLink');
  if (calLink) {
    calLink.setAttribute(
      'href',
      `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
        `Check Air Quality in ${p.city}`
      )}`
    );
  }

  const reductionStat = byId('exposureReductionStat');
  if (reductionStat) {
    reductionStat.textContent = p.purifier ? '~75% Less Exposure' : '~65% Less Exposure';
  }

  setStorage(
    'clear_day_last_plan',
    JSON.stringify({ plan: planData, profile: p, savedAt: Date.now() })
  );
}

/**
 * Render complete personalized plan into UI.
 *
 * @param {Object} planData
 * @param {Object} p
 */
export function renderPlan(planData, p) {
  const reading = planData.reading;
  const aqiVal = reading.aqi;
  const bIdx = bandIndex(aqiVal);
  const band = BANDS[bIdx];

  renderReadingHeader(reading, p, band);

  const sensitiveNotice = isSensitive(p)
    ? ' Your household includes sensitive members, so we use stricter advice.'
    : '';
  byId('verdict').textContent =
    planData.band?.verdict || `${band.msg}${sensitiveNotice} ${localExposureLine(reading.pm25)}`;

  renderDaySlots(byId('day'), planData.day || localDayPlan(aqiVal, p));
  renderTipsList(byId('indoor'), planData.indoor || localIndoorTips(aqiVal, p));
  renderTipsList(byId('swaps'), planData.swaps || localSwapTips(aqiVal, p));

  updateAuxiliaryControls(planData, p);

  byId('empty').hidden = true;
  byId('reading').hidden = false;
  byId('plan').hidden = false;
  byId('main')?.focus({ preventScroll: false });
}
