import React, {Component, RefObject} from "react";

import {withTranslation, WithTranslation} from "react-i18next";

import {StandardButton} from "../../../../components/StandardButton/StandardButton";
import {
  TextInput,
  TextInputProps, TextInputPurpose
} from "../../../../components/TextInput/TextInput";
import {SubSection} from "../../../../components/SubSection/SubSection";

import {changeOutputDirectory} from "../ducks/actions";
import {setTextInputValue} from "../../../../../other/utils/ReactUtils";

import {ipcRenderer as ipc} from "electron";
import {
  electronIpcDialogs,
} from "../../../../../other/constants";

import fse from "fs-extra";
import {changeConversionInputsValid} from "../../ValidInputs/ducks/actions";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    outputDirectory: string,

    changeOutputDirectory: typeof changeOutputDirectory,
    changeConversionInputsValid: typeof changeConversionInputsValid,
  };

type AdditionalProps = WithTranslation;

/**
 * Component used for specifying output directory for the converted model (i.e.
 * for the converted point cloud and/or CAD files).
 */
class OutputDirectory extends Component<Props, {}>
{
  private readonly _outputDirectoryTextInputRef: RefObject<TextInput> = React.createRef();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);

    ipc.on (electronIpcDialogs.OPEN_DIRECTORY_DIALOG.dialogResultEventName, (event: Electron.Event, selectedPath: string) =>
    {
      // don't call .handleOutputDirectoryChange directly, set the new value
      // to the text input component so it can handle validation and all that
      // staff
      setTextInputValue (this._outputDirectoryTextInputRef, selectedPath);

      //this.handleOutputDirectoryChange (selectedPath);
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // VALIDATION
  //////////////////////////////////////////////////////////////////////////////

  validateOutputDirectory: TextInputProps["validateInput"] = (value: string) =>
  {
    let isValid: boolean;
    let errorMessage: string;

    // nothing specified
    if (!value)
    {
      isValid = false;
      errorMessage = "Output directory must be specified.";
    }
    // invalid path
    else if (!fse.pathExistsSync (value))
    {
      isValid = false;
      errorMessage = "Output directory doesn't exist. Please specify an existing directory.";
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
        this.props.changeConversionInputsValid (isValid);
      }
    };
  };

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleOutputDirectoryChange: TextInputProps["handleChange"] = (newValue: string) =>
  {
    this.props.changeOutputDirectory (newValue);
  };

  handleOutputDirectoryBrowseClick = () =>
  {
    ipc.send (electronIpcDialogs.OPEN_DIRECTORY_DIALOG.showDialogEventName);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {t} = this.props;

    return (
      <SubSection title="Output directory">
        <TextInput
          ref={this._outputDirectoryTextInputRef}
          handleChange={this.handleOutputDirectoryChange}
          validateInput={this.validateOutputDirectory}
          value={this.props.outputDirectory}
          inputPurpose={TextInputPurpose.FILE_OR_DIRECTORY}
        />
        <StandardButton title={t("common:buttons.browseForFile")} handleClick={this.handleOutputDirectoryBrowseClick}/>
      </SubSection>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

type Props = AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const OutputDirectoryHOC = withTranslation (null, {withRef: true})(OutputDirectory);

export {OutputDirectoryHOC as OutputDirectory};