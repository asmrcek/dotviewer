import * as winston from "winston";
import * as Transport from 'winston-transport';
import TransportStream from "winston-transport";

////////////////////////////////////////////////////////////////////////////////










// TODO: This file is there just for reference how custom transport stream for winston may look like.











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
 * Custom transport for winston logger which allows us to print to the browser
 * console and, what's important, inspect the passed objects like we usually
 * do when using console methods.
 *
 * IMPORTANT: Don't pass large objects (e.g. an array of 2000 meshes), would
 * cause overflow. It's best suited for passing single or several objects. If
 * you need to inspect a larger object, use traditional console.
 */
class BrowserConsoleDEPRECATED extends TransportStream {

  private methods = {
    debug: 'log',
    error: 'error',
    info: 'info',
    warn: 'warn',
  };

  constructor(opts?: Transport.TransportStreamOptions)
  {
    super(opts);

    // this.level = Level[Level.debug];

    if (opts && opts.level && Level.hasOwnProperty(opts.level)) {
      this.level = opts.level;
    }
    else {
      // TODO this is not getting the level configured in winston.configure
      this.level = winston.level;
    }
  }

  public log(logEntry: winston.LogEntry, callback: any)
  {
    setImmediate(() => {
      (this as any).emit('logged', logEntry);
    });

    console.log(logEntry);

    const incomingLevel: Level = Level[logEntry.level];

    if (incomingLevel <= Level[this.level])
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

      const { message, level, color, objectsToPrint, ...rest } = logEntry;
      const mappedMethod = this.methods[level];

      // JSON trick to get rid of Symbol properties
      const obj = JSON.parse(JSON.stringify(rest));

      let messageToPrint = message;
      let colorToUse = color;

      if (color)
      {
        messageToPrint = "%c" + messageToPrint;

        colorToUse = "color: " + colorToUse;
      }

      if (Object.keys(obj).length === 0)
      {
        if (color)
        {
          console[mappedMethod](messageToPrint, colorToUse);
        }
        else
        {
          console[mappedMethod](messageToPrint);
        }
      }
      else
      {
        if (color)
        {
          console[mappedMethod](messageToPrint, colorToUse, obj);
        }
        else
        {
          console[mappedMethod](messageToPrint, obj);
        }
      }

      if (objectsToPrint)
      {
        Object.entries(objectsToPrint).forEach (([key, value]) =>
        {
          console[mappedMethod]("  " + key, value);
        });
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