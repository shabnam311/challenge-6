/**
 * Clear Day - Client Application
 * Modular ES entry point with zero innerHTML and strict CSP compliance.
 */

import { byId } from './js/dom.js';
import { state, clamp, getStorage } from './js/state.js';
import { DEFAULT_AIR } from './js/constants.js';
import { initPreferences } from './js/prefs.js';
import { sharePlan, shareRwaBulletin } from './js/share.js';
import { renderPlan } from './js/render.js';
import { fetchPlanApi, fetchAirOpenMeteo, askQuestionService } from './js/api.js';

let currentPlanAbortController = null;

function readProfile(form) {
  const g = (name) => form.elements[name];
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

async function executePlanFallback(profile) {
  if (navigator.onLine) {
    const liveReading = await fetchAirOpenMeteo(profile.city).catch(() => null);
    if (liveReading) {
      state.aqi = liveReading;
      state.profile = profile;
      renderPlan({ reading: liveReading }, profile);
      return;
    }
  }

  const fallbackReading = {
    ...DEFAULT_AIR,
    place: `${profile.city} (sample)`,
    sample: true,
    source: 'offline-sample'
  };
  state.aqi = fallbackReading;
  state.profile = profile;
  renderPlan({ reading: fallbackReading }, profile);
}

function validateCityInput(profile) {
  const cityErr = byId('cityErr');
  cityErr.textContent = '';
  if (profile.city.length < 2) {
    cityErr.textContent = 'Enter a city name with at least 2 letters.';
    byId('city')?.focus();
    return false;
  }
  return true;
}

function setSubmittingState(isBusy) {
  const btn = byId('go');
  const box = byId('status');
  btn.disabled = isBusy;
  btn.textContent = isBusy
    ? state.translations.buildingPlan || 'Checking the air…'
    : state.translations.buildPlan || 'Build my plan';
  box?.setAttribute('aria-busy', String(isBusy));
}

async function handleProfileSubmit(e) {
  e.preventDefault();
  const profile = readProfile(e.target);
  if (!validateCityInput(profile)) return;

  setSubmittingState(true);
  currentPlanAbortController?.abort();
  currentPlanAbortController = new AbortController();

  try {
    const planData = await fetchPlanApi({
      profile,
      lang: state.lang,
      signal: currentPlanAbortController.signal
    });
    byId('offlineNotice').hidden = true;
    state.aqi = planData.reading;
    state.profile = profile;
    renderPlan(planData, profile);
  } catch (err) {
    if (err.name === 'AbortError') return;

    if (err.code === 'CITY_NOT_FOUND') {
      const cityErr = byId('cityErr');
      cityErr.textContent =
        'We couldn’t find that city. Check the spelling or try a nearby larger city.';
      byId('city')?.focus();
      return;
    }

    await executePlanFallback(profile);
  } finally {
    setSubmittingState(false);
  }
}

async function handleAskQuestion() {
  const qInput = byId('q');
  const question = qInput?.value.trim();
  const out = byId('ans');
  if (!question || !state.aqi || !out) return;

  out.hidden = false;
  out.textContent = 'Thinking…';

  try {
    const answer = await askQuestionService({
      question,
      aqiData: state.aqi,
      profile: state.profile || {},
      lang: state.lang
    });
    out.textContent = answer;
  } catch {
    out.textContent =
      'I am currently unable to answer. Please refer to your personalized daily schedule above. This is general guidance, not medical advice.';
  }
}

function restoreSavedPlan() {
  const saved = getStorage('clear_day_last_plan');
  if (!saved) return;
  try {
    const parsed = JSON.parse(saved);
    if (parsed?.plan && parsed?.profile) {
      const cityInput = byId('city');
      if (parsed.profile.city && cityInput && !cityInput.value) {
        cityInput.value = parsed.profile.city;
      }
    }
  } catch {
    // Ignore corrupt storage
  }
}

function registerNetworkListeners() {
  window.addEventListener('offline', () => {
    const notice = byId('offlineNotice');
    if (notice) {
      notice.textContent =
        'You are offline. Clear Day is using cached data and local rule-based models.';
      notice.hidden = false;
    }
  });

  window.addEventListener('online', () => {
    const notice = byId('offlineNotice');
    if (notice) notice.hidden = true;
  });

  if (!navigator.onLine) {
    const notice = byId('offlineNotice');
    if (notice) {
      notice.textContent =
        'You are offline. Showing cached routines and deterministic calculations.';
      notice.hidden = false;
    }
  }
}

export function init() {
  initPreferences();

  byId('profile')?.addEventListener('submit', handleProfileSubmit);
  byId('askBtn')?.addEventListener('click', handleAskQuestion);
  byId('shareBtn')?.addEventListener('click', sharePlan);
  byId('rwaBtn')?.addEventListener('click', shareRwaBulletin);
  byId('printBtn')?.addEventListener('click', () => window.print());

  byId('q')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAskQuestion();
    }
  });

  registerNetworkListeners();
  restoreSavedPlan();

  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}
