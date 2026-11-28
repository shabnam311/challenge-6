import { getEffectiveLevel } from './aqiBands.js';

/**
 * Generate a 5-slot time-of-day exposure reduction plan.
 * Pure function: deterministic based on AQI and household profile.
 *
 * @param {number} aqi - US AQI numeric value
 * @param {Object} profile - Household profile
 * @param {boolean} [profile.kids] - Presence of children
 * @param {boolean} [profile.elders] - Presence of seniors
 * @param {boolean} [profile.preg] - Pregnant household member
 * @param {boolean} [profile.cond] - Respiratory/cardiovascular condition
 * @param {boolean} [profile.purifier] - Air purifier ownership
 * @returns {Array<{title: string, time: string, text: string}>} Time slot guidance
 */
export function generateDayPlan(aqi, profile = {}) {
  const lvl = getEffectiveLevel(aqi, profile);
  const plan = [];

  // Early morning (5-9 am)
  plan.push({
    title: 'Early morning',
    time: '5–9 am',
    text:
      lvl >= 2
        ? 'Smog is often heaviest now because cold air traps pollutants near the ground. Keep windows shut. Do indoor stretching instead of a park walk.'
        : 'A fine time for a walk, though air is usually best after the sun is up.'
  });

  // School and commute (8-10 am)
  let commuteAdvice = 'Normal routine.';
  if (lvl >= 3) {
    commuteAdvice =
      'Send children in a well-fitted N95 or FFP2 mask for the walk or ride. Ordinary cloth and surgical masks filter little of the fine particles.';
  } else if (lvl === 2) {
    commuteAdvice = 'Keep outdoor time short and choose back roads over main roads.';
  }
  plan.push({
    title: 'School and commute',
    time: '8–10 am',
    text: commuteAdvice
  });

  // Midday (12-4 pm)
  plan.push({
    title: 'Midday',
    time: '12–4 pm',
    text:
      lvl >= 2
        ? 'Usually the cleanest window. Open windows for 10–15 minutes to refresh the air, then close them. Schedule errands and play here.'
        : 'Great for outdoor play and exercise.'
  });

  // Evening (after 5 pm)
  plan.push({
    title: 'Evening',
    time: 'after 5 pm',
    text:
      lvl >= 2
        ? 'Air worsens again as it cools. Skip outdoor workouts. Avoid busy roads and smoky street-side cooking.'
        : 'Good for a stroll. Check the reading before a long run.'
  });

  // Night (bedtime)
  plan.push({
    title: 'Night',
    time: 'bedtime',
    text: profile.purifier
      ? 'Run the purifier in the bedroom with the door closed. Use medium speed so it stays quiet.'
      : 'Keep the bedroom closed. Consider a purifier or a DIY box-fan filter (see below) for the room where you sleep.'
  });

  return plan;
}
