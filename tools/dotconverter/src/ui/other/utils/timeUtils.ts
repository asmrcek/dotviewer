
const msToSeconds = (ms: number) => ms / 1000;
const secondsToMinutes = (seconds: number) => seconds / 60;
const minutesToHours = (minutes: number) => minutes / 60;
const minutesToSeconds = (minutes: number) => minutes * 60;

const hoursToMinutes = (hours: number) => hours * 60;
const hoursToSeconds = (hours: number) => minutesToSeconds(hoursToMinutes(hours));

/**
 * Formats a time duration in milliseconds to a "h m s" format. Note that some
 * fields from format may not be present, e.g. if hours are 0, then they won't
 * be included. See the examples below.
 *
 * @example
 *
 * 72000000 -> "20h 0m 0s"
 * 72001000 -> "20h 0m 1s"
 *   720000 -> "12m 0s"
 *   721000 -> "12m 1s"
 *    45000 -> "45s"
 *
 * @param   durationInMs
 * @returns               time formatted into "h m s" (e.g. "20h 0m 1s"), "m s" ("12m 0s") or "s" format ("45s")
 */
export function getFormattedDurationTime (durationInMs: number)
{
  if (typeof durationInMs === "undefined")
  {
    return "unknown";
  }

  if (durationInMs < 0)
  {
    throw new Error("Negative time duration not possible.");
  }

  const secondsTotal = msToSeconds (durationInMs);
  const minutesTotal = secondsToMinutes (secondsTotal);
  const hoursTotal = minutesToHours (minutesTotal);

  const hoursRoundedDown: number = Math.floor (hoursTotal);
  const remainingMinutes = minutesTotal - hoursToMinutes(hoursRoundedDown);

  const minutesRoundedDown: number = Math.floor (remainingMinutes);
  const remainingSeconds = secondsTotal - hoursToSeconds(hoursRoundedDown) - minutesToSeconds(minutesRoundedDown);

  const secondsRoundedDown: number = Math.floor (remainingSeconds);

  let formattedTime = "";

  let includeHours = (hoursRoundedDown > 0);
  let includeMinutes = false;
  const includeSeconds = true;

  if (includeHours)
  {
    formattedTime += `${hoursRoundedDown}h `;

    includeMinutes = true;
  }

  if (includeMinutes || (minutesRoundedDown > 0))
  {
    formattedTime += `${minutesRoundedDown}m `;
  }

  if (includeSeconds)
  {
    formattedTime += `${secondsRoundedDown}s`;
  }

  return formattedTime;
}

/**
 * Returns a date given in ms (obtained e.g. by Date.now()) formatted to a
 * locale style date display.
 */
export function getFormattedDateInLocaleStyle (dateAsNumber: number)
{
  if (typeof dateAsNumber === "undefined")
  {
    return "unknown";
  }

  const date = new Date (dateAsNumber);
  const dateParts =
    {
      dayMonthYear    : date.toLocaleDateString (),
      hourMinuteSecond: date.toLocaleTimeString (),
    };

  const dateFormatted = `${dateParts.dayMonthYear} ${dateParts.hourMinuteSecond}`;

  return dateFormatted;
}