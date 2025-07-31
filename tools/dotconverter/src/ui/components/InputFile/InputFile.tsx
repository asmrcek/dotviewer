import React, {Component, ReactElement, RefObject} from "react";

import {withTranslation, WithTranslation} from "react-i18next";

import {ipcRenderer as ipc} from "electron";

import fse from "fs-extra";
import {
  TextInput,
  TextInputProps,
  TextInputPurpose
} from "../TextInput/TextInput";
import {
  ElectronDialogListenerNames,
} from "../../../other/constants";
import {setTextInputValue} from "../../../other/utils/ReactUtils";
import {formatStringArrayForPrint} from "../../../other/utils/utils";
import {validateFilePathForExtension} from "../../../other/validation/validationUtils";
import {MAX_USER_INPUT_TEXT_NAMES_CHARS} from "../../main/constants";
import {StandardButton} from "../StandardButton/StandardButton";
import {DragAndDropFileArea} from "../DragAndDropFileArea/DragAndDropFileArea";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    /**
     * Path to the selected input file.
     */
    inputFile: string,

    changeInputFile: (value: string, isValid: boolean) => void,
    changeInputsValid: (value: boolean) => void,

    electronIpcDialogForSelectingFileFromDisk: ElectronDialogListenerNames,

    /**
     * Accepted file formats of the input file.
     */
    supportedFileFormats: string[],

    /**
     * Tooltip content for the drag and drop area.
     */
    dragAndDropTooltipContent: string | ReactElement,
  };

type AdditionalProps = Partial<WithTranslation>;

/**
 * Component where input file can be specified. It displays path to the chosen
 * file, and possibly error message if the path is not valid (e.g. when file
 * doesn't exists or a file in wrong format is specified). The file may be
 * specified by directly inputting path to the text input, by clicking
 * a browse button (OS dialog for selecting files will be opened), or by
 * dropping a file onto drag and drop area.
 */
class InputFile extends Component<Props, {}>
{
  private readonly _inputFileTextInputRef: RefObject<TextInput> = React.createRef();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);

    ipc.on (this.props.electronIpcDialogForSelectingFileFromDisk.dialogResultEventName, (event: Electron.Event, selectedPath: string) =>
    {
      // it's important not to call .handleInputFileChange() but this
      // instead, because we TextInput contains validation mechanism
      setTextInputValue (this._inputFileTextInputRef, selectedPath);
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  isValid()
  {
    return (this._inputFileTextInputRef.current && this._inputFileTextInputRef.current.state.isValid);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // VALIDATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Validates whether the given path to the input file is okay.
   *
   * @param   value   path to the input file
   * @returns         object with information about the result of the validation
   */
  validateInputFile: TextInputProps["validateInput"] = (value: string) =>
  {
    let isValid: boolean;
    let errorMessage: string;

    // no path
    if (!value)
    {
      isValid = false;
      errorMessage = "Input file must be specified.";
    }
    // invalid path
    else if (!fse.pathExistsSync (value))
    {
      isValid = false;
      errorMessage = "Input file doesn't exist. Please verify the existence of the file at the given path.";
    }
    // forbidden file format
    else if (!validateFilePathForExtension (value, this.props.supportedFileFormats))
    {
      isValid = false;
      errorMessage = `Input file isn't in supported file format. Please choose a file that's in a supported file format (${formatStringArrayForPrint(this.props.supportedFileFormats)}).`;
    }
    else
    {
      isValid = true;
    }

    return {
      isValid: isValid,
      errorMessage: errorMessage,
      callback: () =>
      {
        this.props.changeInputsValid (isValid);
      },
    };
  };

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleInputFileChange: TextInputProps["handleChange"] = (newValue: string, isValid: boolean) =>
  {
    this.props.changeInputFile (newValue, isValid);
  };

  handleInputFileBrowseClick = () =>
  {
    ipc.send (this.props.electronIpcDialogForSelectingFileFromDisk.showDialogEventName);
  };

  handleInputFileDragAndDrop = (dataTransfer: DataTransfer) =>
  {
    // safety check (shouldn't happen, but you never know...)
    if (!dataTransfer || !dataTransfer.files || (dataTransfer.files.length === 0))
    {
      console.error("Cannot retrieve drag and dropped file path.");
    }

    // There may be more than one file, but we currently support
    // drag and dropping only one file, so grab the first one
    const dragAndDroppedFilePath: string = dataTransfer.files[0].path;

    setTextInputValue (this._inputFileTextInputRef, dragAndDroppedFilePath);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {t} = this.props;

    return (
      <>
        <TextInput ref={this._inputFileTextInputRef}
                   value={this.props.inputFile}
                   validateInput={this.validateInputFile}
                   inputPurpose={TextInputPurpose.FILE_OR_DIRECTORY}
                   maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
                   handleChange={this.handleInputFileChange}/>
        <StandardButton handleClick={this.handleInputFileBrowseClick}
                        title={t("common:buttons.browseForFile")}/>
        <DragAndDropFileArea
          onDropHandler={this.handleInputFileDragAndDrop}
          supportedFileFormats={this.props.supportedFileFormats}
          tooltipHelpContent={this.props.dragAndDropTooltipContent}
        />
      </>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

type Props = AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const InputFileHOC = withTranslation (null, {withRef: true})(InputFile);

export {InputFileHOC as InputFile};

// we need this so we can correctly type-annotate ref to this component in our code,
// because since InputFile is HOC it doesn't work..
export {InputFile as InputFileInterface};
