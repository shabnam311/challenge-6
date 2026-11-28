/**
 * Google Calendar reminder integration.
 * Generates direct event template URLs (no OAuth required) for recurring 7 AM daily air quality checks.
 */

/**
 * Generate Google Calendar TEMPLATE URL for daily air check.
 *
 * @param {Object} [options]
 * @param {string} [options.city] - User's target city
 * @param {string} [options.time='070000'] - Time in HHMMSS UTC/local format
 * @returns {string} Fully encoded Google Calendar URL
 */
export function generateCalendarReminderUrl({
  city = 'your city',
  appUrl = 'https://clearday.app'
} = {}) {
  const title = `Check Air Quality in ${city} (Clear Day)`;
  const details = `Review your daily winter smog exposure plan, safest outdoor windows, and indoor air hacks: ${appUrl}`;
  const location = city;

  // Schedule for tomorrow morning at 07:00 local time
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 7, 0, 0);

  const formatGCalDate = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  };

  const endTomorrow = new Date(tomorrow.getTime() + 15 * 60 * 1000); // 15 min reminder
  const dates = `${formatGCalDate(tomorrow)}/${formatGCalDate(endTomorrow)}`;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates,
    details,
    location,
    recur: 'RRULE:FREQ=DAILY'
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
