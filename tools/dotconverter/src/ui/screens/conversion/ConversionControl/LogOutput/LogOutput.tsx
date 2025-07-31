import React, {Component, RefObject} from "react";

import update from "immutability-helper";

import classNames from "classnames";

import "./LogOutput.module.scss";
import {downloadStringAsTextFile} from "../../../../../../../../app/src/viewer/js/utils/MiscUtils";

import path from "path";
import fse from "fs-extra";
import {__CONVERTER_APP_INFO__} from "../../../../../globals";

import si from "systeminformation";
import os from "os";
import {
  connectUiLoggingComponent,
  convlog, getLogFilename
} from "../../../../../other/logging/converterLogging";

////////////////////////////////////////////////////////////////////////////////

type LogOutputProps =
  {
    title: string,
    pathToFolderWhereToSaveLog: string,
    conversionInProgress: boolean,
  };

type LogOutputState =
  {
    text: string,
    shouldScrollToNewest: boolean,
  };

////////////////////////////////////////////////////////////////////////////////

export class LogOutput extends Component<LogOutputProps, LogOutputState>
{
  private _logElemRef: RefObject<HTMLDivElement> = React.createRef();
  private _logTextElemRef: RefObject<HTMLDivElement> = React.createRef();

  private _lastLogPreparedForExport: string;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props: LogOutputProps)
  {
    super (props);

    connectUiLoggingComponent (this.addText);
  }

  state =
    {
      text: "",
      shouldScrollToNewest: false,
    };

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Generates a log file and launches "Save As..." window that allows the user
   * to save the log to a desired location.
   */
  private _exportLogToFileAndSaveAs = async () =>
  {
    if (this._lastLogPreparedForExport)
    {
      downloadStringAsTextFile (this._lastLogPreparedForExport, getLogFilename());
    }
  };

  /**
   * Generates a log file and saves it to the disk.
   */
  exportLogToFileAndSaveToDisk = async (outputFilepath: string) =>
  {
    //const outputFilepath: string = path.join (CONVERTER_LOG_FOLDER_DIR, logFilename);

    const ouputFilepathAbsolute: string = path.resolve(outputFilepath);

    convlog.info(`Saving log to '${ouputFilepathAbsolute}'`);

    const logForExport = await this.generateLogForExport();

    // save the prepared log - useful if the user invokes _exportLogToFileAndSaveAs() later
    this._lastLogPreparedForExport = logForExport;

    try
    {
      await fse.outputFile (outputFilepath, logForExport);
    }
    catch (err)
    {
      console.error (`Error while saving log to disk into '${ouputFilepathAbsolute}'. Error: ${err.toString()}`);
    }

    // note: this line won't appear in the log that was saved to disk, but it
    // doesn't matter. It's good if we inform the user.
    convlog.info(`Log saved to disk into '${ouputFilepathAbsolute}'`);
  };


  /**
   * Adds the passed text to the current log text.
   */
  addText = (text: string) =>
  {
    this.setState((prevState: LogOutputState) =>
    {
      return update (prevState,
        {
          text:
            {
              $set: prevState.text + text,
            },

          shouldScrollToNewest:
            {
              $set: true,
            },
        });
    });
  };

  /**
   * Replace the entire log with the passed text.
   */
  setText = (text: string) =>
  {
    this.setState((prevState: LogOutputState) =>
    {
      return update (prevState,
        {
          text:
            {
              $set: text,
            },

          shouldScrollToNewest:
            {
              $set: true,
            },
        });
    });
  };

  /**
   * Clears the entire log.
   */
  clearText = () =>
  {
    this.setText ("");
  };

  /**
   * Scrolls the page such that component is in the view.
   */
  scrollIntoView = () =>
  {
    if (this._logElemRef.current)
    {
      this._logElemRef.current.scrollIntoView();
    }
  };

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Generates a log file. The log file contains the current conversion log plus
   * some useful info about system and converter app.
   *
   * @returns string that represents log file (can be serialized)
   */
  generateLogForExport = async () =>
  {
    let log: string = "";

    log += "-------------------------------------------------" + os.EOL;
    log += "CONVERSION LOG" + os.EOL;
    log += "-------------------------------------------------" + os.EOL + os.EOL;
    log += normalizeLineEndings (this.state.text) + os.EOL + os.EOL;
    log += "-------------------------------------------------" + os.EOL;
    log += "APP AND SYSTEM INFO" + os.EOL;
    log += "-------------------------------------------------" + os.EOL + os.EOL;

    const usefulInfo =
      {
        infoComment: `This JSON object contains information about the used converter application and about system (hardware) of the machine on which the application did the conversion.`,

        converterApplicationInfo:
          {
            name   : __CONVERTER_APP_INFO__.appName,
            version: __CONVERTER_APP_INFO__.appVersion,
          },

        systemInfo: {},
      };

    try
    {
      const systemInfo = await si.getStaticData ();

      usefulInfo.systemInfo = systemInfo;
    }
    catch (err)
    {
      console.error (`Cannot retrieve system info: ${err.toString ()}`);

      usefulInfo.systemInfo = "Error - sorry, system info couldn't have been retrieved.";
    }

    const usefulInfoAsString = JSON.stringify (usefulInfo, null, 2);

    log += normalizeLineEndings (usefulInfoAsString) + os.EOL;

    log += "-------------------------------------------------" + os.EOL;

    return log;
  };

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE
  //////////////////////////////////////////////////////////////////////////////

  componentDidUpdate ()
  {
    if (this._logTextElemRef.current)
    {
      // Scroll to bottom on each update so the most recent log lines are always
      // visible on component update. Notice that scrolling happens only when
      // the shouldScrollToNewest flag is set to prevent scrolling when the
      // component isn't really updated, but is re-rendered for some reason.
      if (this.state.shouldScrollToNewest)
      {
        this._logTextElemRef.current.scrollTop = this._logTextElemRef.current.scrollHeight;

        this.setState((prevState: LogOutputState) =>
        {
          return update (prevState,
            {
              shouldScrollToNewest:
                {
                  $set: false,
                },
            });
        });
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    // don't display the component if there's no log available (or it was
    // cleared, whatever)
    if (!this.state.text)
    {
      return null;
    }

    const logAvailableForExport = Boolean (this._lastLogPreparedForExport);

    return (
      <div styleName="LogOutput" ref={this._logElemRef}>
        <div className={classNames({"excludeFromOverlay": this.props.conversionInProgress})} styleName="logControl">
          <div styleName="logTitle">{this.props.title}</div>
        </div>

        <div className={classNames({"excludeFromOverlay": this.props.conversionInProgress})} styleName="logText" ref={this._logTextElemRef}>{this.state.text}</div>
        <div styleName="logSaveButtonWrapper">
          <div
            styleName={`logSaveButton ${logAvailableForExport ? "" : "disabled"}`}
            onClick={this._exportLogToFileAndSaveAs}>Export to file
          </div>
        </div>
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Normalizes (replaces) line endings in the given string so that all are the
 * same and match the operating-system end of line character/s.
 */
function normalizeLineEndings (text: string): string
{
  return text.replace (/\r?\n/g, os.EOL);
}
