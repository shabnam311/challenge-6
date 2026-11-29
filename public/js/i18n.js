import { byId } from './dom.js';
import { state } from './state.js';

const I18N_ELEMENT_MAP = [
  ['hero-heading', 'heroTitle'],
  ['hero-desc', 'heroDesc'],
  ['cityHint', 'cityHint'],
  ['householdLegend', 'householdLegend'],
  ['labelKids', 'kidsLabel'],
  ['labelElders', 'eldersLabel'],
  ['labelPreg', 'pregLabel'],
  ['labelCond', 'condLabel'],
  ['labelMode', 'commuteLabel'],
  ['labelKm', 'kmLabel'],
  ['labelFuel', 'fuelLabel'],
  ['labelPurifier', 'purifierLabel'],
  ['empty', 'emptyPrompt'],
  ['h-day', 'dayTitle'],
  ['sub-day', 'daySub'],
  ['h-in', 'indoorTitle'],
  ['sub-in', 'indoorSub'],
  ['h-sw', 'swapsTitle'],
  ['sub-sw', 'swapsSub'],
  ['h-ask', 'askTitle'],
  ['hint-q', 'askHint'],
  ['askBtn', 'askBtn'],
  ['disclaimer-text', 'disclaimer'],
  ['footer-text', 'footer']
];

/**
 * Apply loaded translations across the DOM using declarative mapping.
 *
 * @param {Object} translations
 */
export function applyTranslations(translations) {
  document.documentElement.lang = state.lang;
  for (const [id, key] of I18N_ELEMENT_MAP) {
    const el = byId(id);
    if (el && translations[key]) {
      el.textContent = translations[key];
    }
  }

  const goBtn = byId('go');
  if (goBtn && !goBtn.disabled && translations.buildPlan) {
    goBtn.textContent = translations.buildPlan;
  }

  const shareBtn = byId('shareBtn');
  if (shareBtn && translations.shareBtn) {
    shareBtn.textContent = `📋 ${translations.shareBtn}`;
  }
}

/**
 * Fetch and apply translations for target language.
 *
 * @param {string} lang
 * @returns {Promise<void>}
 */
export async function loadTranslations(lang) {
  try {
    const res = await fetch(`./i18n/${lang}.json`);
    if (res.ok) {
      state.translations = await res.json();
      applyTranslations(state.translations);
    }
  } catch {
    // Graceful fallback to existing DOM content
  }
}
