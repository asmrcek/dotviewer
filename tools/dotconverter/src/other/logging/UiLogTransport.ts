import * as winston from "winston";
//import * as Transport from "winston-transport";
import TransportStream from "winston-transport";
import os from "os";

////////////////////////////////////////////////////////////////////////////////

// export const cadconsole = winston.createLogger({
//
//   format: format.combine(
//     format.simple()
//   ),
//
//   transports: [
//     // if this ceases to work for some reason, use code from https://github.com/winstonjs/winston/issues/287#issuecomment-342548043
//     new BrowserConsole(
//       {
//         format: winston.format.simple(),
//         level: "debug",
//       },
//     ) as any as TransportStream,
//   ]
// });

/**
 * Custom transport for winston logger which allows us to print log messages
 * to an element in our user interface - the user may then see the log live.
 */
export class UiLogTransport extends TransportStream
{

  private methods = {
    debug: 'log',
    error: 'error',
    info: 'info',
    warn: 'warn',
  };

  /**
   * Callback for writing into our user interface log component.
   */
  private readonly _uiLogCallback: Function;

  constructor (uiLogCallback: Function, opts?: TransportStream.TransportStreamOptions)
  {
    super(opts);

    this._uiLogCallback = uiLogCallback;

    // this.level = Level[Level.debug];

    if (opts && opts.level && Level.hasOwnProperty(opts.level)) {
      this.level = opts.level;
    }
    else {
      // TODO this is not getting the level configured in winston.configure
      this.level = winston.level;
    }
  }

  // setUiLogCallback (uiLogCallback: Function)
  // {
  //   this._uiLogCallback = uiLogCallback;
  // }

  public log(logEntry: winston.LogEntry, callback: any)
  {
    setImmediate(() => {
      (this as any).emit('logged', logEntry);
    });

    //console.log(logEntry);

    //const incomingLevel: Level = Level[logEntry.level];

    //if (incomingLevel <= Level[this.level])
    {
      // .color = our custom property that specifies color in which the text
      // should be colored
      //
      // Example of .color usage:
      //
      // logger.log({
      //   level: "info",
      //   color: "red",
      //   message: "this will be colored in red",
      // });
      //
      // ... the above is equivalent to:
      // console.info("%c this will be colored in red", "color: red");

      // .objectsToPrint = our custom property, dictionary where values are
      // objects that will be printed in the console - these objects can be
      // inspected. Keys are strings that will be printed before objects.
      //
      // Example of .objectsToPrint usage:
      //
      // const layer = {name: "my layer", layerColor: "black"};
      //
      // logger.log({
      //   level: "error",
      //   message: "Found a layer without material.",
      //   objectsToPrint:
      //   {
      //     "layer without material": layer,
      //   }
      // });
      //
      // ... the above is equivalent to:
      // console.error("Found a layer without material.");
      // console.error("  layer without material", layer);
      //
      // Note: if you specify also a .color, only the message will be colored
      // in that color (i.e. "Found a layer without material.").

      const {message, level, ...rest} = logEntry;

      if (this._uiLogCallback)
      {
        // add a newline after each message
        this._uiLogCallback (message + os.EOL);
      }
    }

    callback();
  }
}

enum Level {
  error = 0,
  warn = 1,
  info = 2,
  debug = 4,
}
