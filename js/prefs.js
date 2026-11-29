import { byId } from './dom.js';
import { state, getStorage, setStorage, removeStorage } from './state.js';
import { loadTranslations } from './i18n.js';

/**
 * Initialize high-contrast theme preference and toggle listener.
 */
function initContrastToggle() {
  const contrastBtn = byId('contrast');
  if (!contrastBtn) return;

  const stored = getStorage('clear_day_contrast', 'normal');
  if (stored === 'high') {
    document.documentElement.dataset.contrast = 'high';
    contrastBtn.setAttribute('aria-pressed', 'true');
  }

  contrastBtn.addEventListener('click', (e) => {
    const isHigh = document.documentElement.dataset.contrast !== 'high';
    document.documentElement.dataset.contrast = isHigh ? 'high' : 'normal';
    setStorage('clear_day_contrast', isHigh ? 'high' : 'normal');
    e.currentTarget.setAttribute('aria-pressed', String(isHigh));
  });
}

/**
 * Initialize scalable text size preference and toggle listener.
 */
function initTextSizeToggle() {
  const textSizeBtn = byId('textSize');
  if (!textSizeBtn) return;

  const stored = getStorage('clear_day_text_size', 'normal');
  if (stored === 'larger') {
    document.documentElement.style.fontSize = '125%';
    textSizeBtn.setAttribute('aria-pressed', 'true');
  }

  textSizeBtn.addEventListener('click', (e) => {
    const isLarge = document.documentElement.style.fontSize !== '125%';
    document.documentElement.style.fontSize = isLarge ? '125%' : '100%';
    setStorage('clear_day_text_size', isLarge ? 'larger' : 'normal');
    e.currentTarget.setAttribute('aria-pressed', String(isLarge));
  });
}

/**
 * Initialize language selector dropdown and change listener.
 */
function initLangSelect() {
  const langSelect = byId('langSelect');
  if (!langSelect) return;

  const stored = getStorage('clear_day_lang', 'en');
  state.lang = stored;
  langSelect.value = stored;
  if (stored !== 'en') loadTranslations(stored);

  langSelect.addEventListener('change', (e) => {
    const newLang = e.target.value;
    state.lang = newLang;
    setStorage('clear_day_lang', newLang);
    loadTranslations(newLang);
    if (state.profile && state.aqi) {
      byId('go')?.click();
    }
  });
}

/**
 * Initialize Gemini API Key dialog button for client-side direct access on static hosts.
 */
function initApiKeyButton() {
  const apiKeyBtn = byId('apiKeyBtn');
  if (!apiKeyBtn) return;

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
        removeStorage('clear_day_gemini_key');
        apiKeyBtn.textContent = 'AI Key';
        apiKeyBtn.setAttribute('aria-pressed', 'false');
      }
    }
  });
}

/**
 * Wire all user preference toggles and restore stored settings.
 */
export function initPreferences() {
  initContrastToggle();
  initTextSizeToggle();
  initLangSelect();
  initApiKeyButton();
}
