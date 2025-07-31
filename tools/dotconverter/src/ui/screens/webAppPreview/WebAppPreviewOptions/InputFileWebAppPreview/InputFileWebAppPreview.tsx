import React, {Component, RefObject} from "react";

import {withTranslation, WithTranslation} from "react-i18next";

import {ipcRenderer as ipc} from "electron";

import fse from "fs-extra";
import {
  electronIpcDialogs,
  supportedWebAppFileFormats
} from "../../../../../other/constants";
import {setTextInputValue} from "../../../../../other/utils/ReactUtils";
import {
  TextInput,
  TextInputProps, TextInputPurpose
} from "../../../../components/TextInput/TextInput";
import {validateFilePathForExtension} from "../../../../../other/validation/validationUtils";
import {SubSection} from "../../../../components/SubSection/SubSection";
import {StandardButton} from "../../../../components/StandardButton/StandardButton";
import {DragAndDropFileArea} from "../../../../components/DragAndDropFileArea/DragAndDropFileArea";
import {formatStringArrayForPrint} from "../../../../../other/utils/utils";
import {inputFileWebAppPreviewSelector} from "../ducks/selectors";
import {changeInputFileWebAppPreview} from "../ducks/actions";
import {changeWebAppPreviewInputsValid} from "../../ValidInputs/ducks/actions";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    inputFileWebAppPreview: ReturnType<typeof inputFileWebAppPreviewSelector>,

    changeInputFileWebAppPreview: typeof changeInputFileWebAppPreview,
    changeWebAppPreviewInputsValid: typeof changeWebAppPreviewInputsValid,
  };

type AdditionalProps = Partial<WithTranslation>;

/**
 * Component where input file for web app preview conversion can be specified.
 */
class InputFileWebAppPreview extends Component<Props, {}>
{
  private readonly _inputFileTextInputRef: RefObject<TextInput> = React.createRef();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);

    ipc.on (electronIpcDialogs.OPEN_HTML_FILE_DIALOG.dialogResultEventName, (event: Electron.Event, selectedPath: string) =>
    {
      // it's important not to call .handleInputFileWebAppPreviewChange() but this
      // instead, because we TextInput contains validation mechanism
      setTextInputValue (this._inputFileTextInputRef, selectedPath);
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // VALIDATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Validates whether the given path to the CAD file is okay.
   *
   * @param   value   path to the CAD file
   * @returns         object with information about the result of the validation
   */
  validateInputFileWebAppPreview: TextInputProps["validateInput"] = (value: string) =>
  {
    let isValid: boolean;
    let errorMessage: string;

    // no path
    if (!value)
    {
      isValid = false;
      errorMessage = "Input file must be specified. Please specify a path to a file.";
    }
    // invalid path
    else if (!fse.pathExistsSync (value))
    {
      isValid = false;
      errorMessage = "Input file doesn't exist. Please verify the existence of the file at the given path.";
    }
    // forbidden file format
    else if (!validateFilePathForExtension (value, supportedWebAppFileFormats))
    {
      isValid = false;
      errorMessage = `Input file isn't in supported file format. Please choose a file that's in a supported file format (${formatStringArrayForPrint(supportedWebAppFileFormats)}).`;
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
        this.props.changeWebAppPreviewInputsValid (isValid);
      },
    };
  };

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleInputFileWebAppPreviewChange: TextInputProps["handleChange"] = (newValue: string) =>
  {
    this.props.changeInputFileWebAppPreview (newValue);
  };

  handleInputFileWebAppPreviewBrowseClick = () =>
  {
    ipc.send (electronIpcDialogs.OPEN_HTML_FILE_DIALOG.showDialogEventName);
  };

  handleInputFileWebAppPreviewDragAndDrop = (dataTransfer: DataTransfer) =>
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
        <SubSection title="Input file">
          <TextInput ref={this._inputFileTextInputRef}
                     value={this.props.inputFileWebAppPreview}
                     validateInput={this.validateInputFileWebAppPreview}
                     inputPurpose={TextInputPurpose.FILE_OR_DIRECTORY}
                     handleChange={this.handleInputFileWebAppPreviewChange}/>
          <StandardButton handleClick={this.handleInputFileWebAppPreviewBrowseClick}
                          title={t("common:buttons.browseForFile")}/>
          <DragAndDropFileArea
            onDropHandler={this.handleInputFileWebAppPreviewDragAndDrop}
            supportedFileFormats={supportedWebAppFileFormats}
            tooltipHelpContent={t("common:tooltips.dragAndDropWebApp")}
          />
        </SubSection>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

type Props = AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const InputFileWebAppPreviewHOC = withTranslation (null, {withRef: true})(InputFileWebAppPreview);

export {InputFileWebAppPreviewHOC as InputFileWebAppPreview};
