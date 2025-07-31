/**
 * This file contains logger/s (of winston NPM package) for the converter
 * application.
 */

////////////////////////////////////////////////////////////////////////////////

import winston, {format, Logger} from "winston";
import {TransportStreamOptions} from "winston-transport";
import {mark, stop} from "marky";
import {UiLogTransport} from "./UiLogTransport";

////////////////////////////////////////////////////////////////////////////////
// LOGGER AND ADDING TRANSPORTS
////////////////////////////////////////////////////////////////////////////////

/**
 * Winston logger for dotconverter. You should use this logger to log everything
 * interesting that happens during the conversion, i.e. it should log what is
 * currently happening, possible warning, errors and such.
 *
 * IMPORTANT:
 * Don't print "live" objects (such as three.js objects or similar) with the
 * logger. Use classic console methods for that. The reason - live objects
 * cannot be serialized very well, thus cannot be printed very well (remember,
 * we print to file). In other words, if you print objects via logger, print
 * only such objects that have serializable content.
 */
export const convlog = winston.createLogger({

  format: format.combine(
    format.simple()
  ),

  transports: [
    // will be added dynamically
  ]
});

addConsoleTransportForConverterlog();

/**
 * Useful mainly for [dev]. We get logs in console.
 */
function addConsoleTransportForConverterlog()
{
  convlog.add (new winston.transports.Console());
}

// in the end, not used, but may be useful..
function addFileTransportForConverterlog (logName: string)
{
  convlog.add (new winston.transports.File({
    filename: logName,
    //handleExceptions: true
  }));
}

/**
 * Necessary for production - we get logs in UI component this way.
 *
 * @param uiLogCallback   callback for writing into our user interface log component (receives log message as an argument)
 * @param opts            transport stream options for winston TransportStream
 */
function addUiLogTransportForCadlog (
  {
    uiLogCallback,
    opts,
  }:
    {
      uiLogCallback: Function,
      opts?: TransportStreamOptions,
    })
{
  convlog.add (new UiLogTransport(uiLogCallback, opts));
}

////////////////////////////////////////////////////////////////////////////////
// CONNECTING TO UI
////////////////////////////////////////////////////////////////////////////////

/**
 * Call this function from the constructor of your UI component where you want
 * to render (live) log output.
 *
 * @param uiLogCallback   function that receives the log message and prints it to the UI component
 */
export function connectUiLoggingComponent (uiLogCallback: Function)
{
  addUiLogTransportForCadlog ({
    uiLogCallback: uiLogCallback,
  });
}

////////////////////////////////////////////////////////////////////////////////
// LOGGING UTILS
////////////////////////////////////////////////////////////////////////////////

/**
 * Dictionary where keys are action names (these are internal), and values are
 * action titles (these are displayed in the output). It exists so we need to
 * pass action title just once, into .logActionStart(). The .logActionEnd()
 * will then just read the title from the dictionary using action name.
 */
const executionLoggingActionNamesToTitlesMap: {[actionName: string]: string} = {};

/**
 * Use this function before logical blocks of actions, for example we may call
 * it before we start optimization of meshes. If you use this function, you
 * should also call .logActionEnd() after the block ends.
 *
 * @param logger      logger that will be used to log the action start
 * @param actionName  name of the action (for internal purpose, e.g. "mesh_optimization"), should be also used in corresponding .logActionEnd() call
 * @param actionTitle how the action will be logged in the log (this will be visible in the log, e.g. "Mesh optimization")
 */
export async function logActionStart (logger: Logger, actionName: string, actionTitle: string)
{
  mark (actionName);

  // safety warning
  if (executionLoggingActionNamesToTitlesMap[actionName])
  {
    console.warn(`The action name '${actionName}' has already action title assigned ('${executionLoggingActionNamesToTitlesMap[actionName]}'). This means that the timer was already started in the past. Maybe you did start it now again by mistake?`);
  }

  executionLoggingActionNamesToTitlesMap[actionName] = actionTitle;

  logger.log ({
    level: "info",
    message: `Starting '${actionTitle}'`,
  });

  await delayForUiLoggingToCatchUp();
}

/**
 * If you put logActionStart() before some logical block of actions, put this
 * function after that logical block.
 *
 * @param logger      logger that will be used to log the action start
 * @param actionName  name of the action (for internal purpose, e.g. "mesh_optimization"), should be the same as the one used in corresponding logActionStart() call
 */
export async function logActionEnd (logger: Logger, actionName: string)
{
  let actionTitle: string;
  if (executionLoggingActionNamesToTitlesMap[actionName])
  {
    actionTitle = executionLoggingActionNamesToTitlesMap[actionName];
  }
  else
  {
    console.error (`The action name ${actionName} doesn't have action title assigned. Maybe you forgot to start the timer?`);

    actionTitle = "(unknown action)";
  }

  // duration of the action in ms
  const {duration} = stop (actionName);

  const durationInMsFormatted = duration.toFixed (0);
  const durationInSecondsFormatted = (duration / 1000).toFixed(1);

  logger.log ({
    level: "info",
    message: `Finished '${actionTitle}' in ${durationInMsFormatted}ms (${durationInSecondsFormatted}s)`,
  });

  await delayForUiLoggingToCatchUp();

  return duration as number;
}

/**
 * Our converter doesn't use web workers (it's problematic since we use three.js
 * loaders and such) and as a consequence, it may (and will) happen that during
 * the conversion process, update of UI will be "blocked" by intensive
 * computations. This is a problem for our logging component that shall
 * display live log output from the conversion.
 *
 * The solution is to call this function after each block of intensive
 * computation task. We call this function in logActionStart and logActionEnd
 * which is okay for majority of conversion "stages" and you don't need to care
 * very much about all this, however, if some stage  contains (typically)
 * a for-cycle that does intensive task (such as
 * in CadFbxSceneGraphParser._parseCadArchiveForLayerFbxSceneGraphs()), it's good
 * idea to call this function at the end of each iteration of that cycle.
 *
 * @see logActionStart
 * @see logActionEnd
 * @see CadFbxSceneGraphParser#_parseCadArchiveForLayerFbxSceneGraphs
 */
export async function delayForUiLoggingToCatchUp ()
{
  // 1ms is sufficient

  return new Promise((resolve, reject) =>
  {
    setTimeout(resolve, 1);
  });

  //return delay(1);
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Returns a filename for the conversion log based on the passed/current date.
 *
 * @returns e.g. something like "conversion_log__06-Feb-2019--16-41-13.txt"
 */
export function getLogFilename (curDate: Date = new Date())
{
  // if some time information is only single digit, i.e. 6, we want to have it
  // as "06"
  const ensureTwoDigits = (num: number): string => (num < 10) ? ("0" + num.toString()): num.toString();

  const dayInMonth = ensureTwoDigits (curDate.getDate());
  const monthName: string = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ][curDate.getMonth()];
  const year: number = curDate.getFullYear();

  const hours = ensureTwoDigits (curDate.getHours());
  const minutes = ensureTwoDigits (curDate.getMinutes());
  const seconds = ensureTwoDigits (curDate.getSeconds());

  const logFilename = `conversion_log__${dayInMonth}-${monthName}-${year}--${hours}-${minutes}-${seconds}.txt`;

  return logFilename;
}
