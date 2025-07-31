import React, {ChangeEvent, Component, ReactElement, RefObject} from "react";

import {bindActionCreators, Dispatch} from "redux";
import {connect} from "react-redux";

import {withTranslation, WithTranslation} from "react-i18next";
import {SubSection} from "../../../../components/SubSection/SubSection";
import {
  TextInput, TextInputProps,
  TextInputPurpose
} from "../../../../components/TextInput/TextInput";
import {validateFilePathForExtension} from "../../../../../other/validation/validationUtils";
import {
  DotconverterState,
  GeoOrthoPhotoPixelSizeSource
} from "../../../../store/state/types";
import {formatStringArrayForPrint} from "../../../../../other/utils/utils";
import {changePixelSizeGeoOrthoPhoto} from "../ducks/actions";
import {changeGeoOrthoPhotoInputsValid} from "../../ValidInputs/ducks/actions";

import classNames from "classnames";

import {ipcRenderer as ipc} from "electron";

import styles from "./PixelSize.module.scss";
import {InlineTooltipHelp} from "../../../../components/TooltipHelp/InlineTooltipHelp/InlineTooltipHelp";
import {StandardButton} from "../../../../components/StandardButton/StandardButton";
import {setTextInputValue} from "../../../../../other/utils/ReactUtils";
import {electronIpcDialogs} from "../../../../../other/constants";
import {
  changeGeoOrthoPhotoPixelSizeSource,
  changeGeoOrthoPhotoUsedTiffWorldFile
} from "../../../../store/uncategorized/NonPersistentData/ducks/actions";

import fse from "fs-extra";
import {toast} from "react-toastify";
import {inputFileGeoOrthoPhotoSelector} from "../ducks/selectors";
import {readPixelSizeFromTfw} from "../../../../../other/geo/worldFileUtils";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    pixelSize: DotconverterState["conversion"]["geoOrthoPhotoConversionOptions"]["pixelSizeGeoOrthoPhoto"],
    changePixelSize: typeof changePixelSizeGeoOrthoPhoto,
    changeInputsValid: typeof changeGeoOrthoPhotoInputsValid,

    pixelSizeSource: DotconverterState["nonPersistentData"]["geoOrthoPhotoConversion"]["pixelSizeSource"],
    usedTiffWorldFile: DotconverterState["nonPersistentData"]["geoOrthoPhotoConversion"]["usedTiffWorldFile"],

    inputFileGeoOrthoPhoto: ReturnType<typeof inputFileGeoOrthoPhotoSelector>,
    inputFileGeoOrthoPhotoContainsPixelSize: boolean,

    changeGeoOrthoPhotoPixelSizeSource: typeof changeGeoOrthoPhotoPixelSizeSource,
    changeGeoOrthoPhotoUsedTiffWorldFile: typeof changeGeoOrthoPhotoUsedTiffWorldFile,
    //inputsValid: boolean,
  };

type AdditionalProps = Partial<WithTranslation>;

class PixelSize extends Component<Props, {}>
{
  //private readonly _inputTiffWorldFileTextInputRef : RefObject<TextInput> = React.createRef();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);

    ipc.on (electronIpcDialogs.OPEN_TIFF_WORLD_FILE_DIALOG.dialogResultEventName, (event: Electron.Event, selectedPath: string) =>
    {
      const pixelSizeFromTiffWorldFile = readPixelSizeFromTfw (selectedPath);
      if (pixelSizeFromTiffWorldFile)
      {
        this.props.changePixelSize (pixelSizeFromTiffWorldFile);
        this.props.changeGeoOrthoPhotoPixelSizeSource (GeoOrthoPhotoPixelSizeSource.FROM_TIFF_WORLD_FILE);
        this.props.changeGeoOrthoPhotoUsedTiffWorldFile (selectedPath);
      }
      else
      {
        toast.error("Failed to obtain pixel size from TIFF World File (maybe it's corrupted or invalid). Verify it's ok or try to choose a different file.");
      }
    });
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // VALIDATION
  //////////////////////////////////////////////////////////////////////////////

  // TODO update docs
  /**
   * Validates whether the
   *
   * @param   value   path to the input file
   * @returns         object with information about the result of the validation
   */
  validateInput: TextInputProps["validateInput"] = (value: string) =>
  {
    let isValid: boolean;
    let errorMessage: string;

    const validationRegex = /^[-]?\d+(\.\d+)?$/;

    // no path
    if (!value)
    {
      isValid = false;
      errorMessage = "Pixel size must be specified.";
    }
    else if (Number(value) === 0)
    {
      isValid = false;
      errorMessage = "Pixel size cannot be 0.";
    }
    else if (!validationRegex.test(value))
    {
      isValid = false;
      errorMessage = "Invalid pixel size format. Please type a number like 0.0026, 1.0 or similar. ";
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

  handleInputChangePixelSizeX: TextInputProps["handleChange"] = (newValue: string, isValid: boolean, changeComesFromUserInteraction: boolean) =>
  {
    this.props.changePixelSize ([newValue as any as number, this.props.pixelSize[1]]);

    if (changeComesFromUserInteraction)
    {
      this.props.changeGeoOrthoPhotoPixelSizeSource (GeoOrthoPhotoPixelSizeSource.MANUAL_INPUT);
    }

    console.log("handleInputChangePixelSizeX, pixelSizeSource: ", this.props.pixelSizeSource)
  };

  handleInputChangePixelSizeY: TextInputProps["handleChange"] = (newValue: string, isValid: boolean, changeComesFromUserInteraction: boolean) =>
  {
    this.props.changePixelSize ([this.props.pixelSize[0], newValue as any as number]);

    if (changeComesFromUserInteraction)
    {
      this.props.changeGeoOrthoPhotoPixelSizeSource (GeoOrthoPhotoPixelSizeSource.MANUAL_INPUT);
    }

    console.log("handleInputChangePixelSizeY, pixelSizeSource: ", this.props.pixelSizeSource)
  };

  handleSetFromTiffWorldFileClick = () =>
  {
    ipc.send (electronIpcDialogs.OPEN_TIFF_WORLD_FILE_DIALOG.showDialogEventName);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  private _getPixelSizeSourceFormattedInfo(): ReactElement
  {
    switch (this.props.pixelSizeSource)
    {
      case GeoOrthoPhotoPixelSizeSource.FROM_INPUT_FILE:
      {
        return (
          <div className={styles.pixelSizeInfo}>Pixel size was set automatically from the input file.</div>
        );
      }
        break;

      case GeoOrthoPhotoPixelSizeSource.FROM_TIFF_WORLD_FILE:
      {
        return (
          <div className={styles.pixelSizeInfo}>Pixel size was set automatically from the TIFF World File at <span className={styles.filename}>{this.props.usedTiffWorldFile}</span>.</div>
        );
      }
        break;

      default:
      {
        return null;
      }
        break;
    }
  }

  render()
  {
    const {t} = this.props;

    const pixelSizeTooltip = <InlineTooltipHelp
      content={t("common:tooltips.pixelSizeGeoOrthoPhoto")}
      // customCssClassButton={styles.tooltipHelpButton}
      // customCssClassContent={styles.tooltipHelpContent}
      // placement="right-start"
      // flipBehavior={["left", "bottom"]}
    />;

    //const pixelSizeFormattedInfo = this._getPixelSizeSourceFormattedInfo();

    // TODO make changes to layout so it will be like this:
    /*


    x: |<text input>| |----------------------| |----------------------|
                      | Set from input file  | | Set from TFW         |
    y: |<text input>| |----------------------| |----------------------|

    In other words, the container will look something like this:

    |----------------|-----------------------------------
    |  input x       |                |                 |
    |----------------|  button        |  button         |
    |  input y       |                |                 |
    |----------------|-----------------------------------


     */
    return (
      <>
        <SubSection title={"Pixel size"} tooltip={pixelSizeTooltip}>

          {this._getPixelSizeSourceFormattedInfo()}

          <div>
            <div className={styles.pixelSizeInputs}>
              <div className={classNames(styles.PixelSize, styles.x)}>
                <div className={styles.pixelSizeAxis}>x:</div>
                <TextInput //ref={this._inputFileTextInputRef}
                  value={String(this.props.pixelSize[0])}
                  validateInput={this.validateInput}
                  inputPurpose={TextInputPurpose.NUMBER}
                  //maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
                  handleChange={this.handleInputChangePixelSizeX}/>
              </div>
              <div className={styles.PixelSize}>
                <div className={styles.pixelSizeAxis}>y:</div>
                <TextInput //ref={this._inputFileTextInputRef}
                  value={String(this.props.pixelSize[1])}
                  validateInput={this.validateInput}
                  inputPurpose={TextInputPurpose.NUMBER}
                  //maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
                  handleChange={this.handleInputChangePixelSizeY}/>
              </div>
            </div>
            <div className={styles.pixelSourceButtons}>
                {
                  this.props.inputFileGeoOrthoPhotoContainsPixelSize &&
                  (
                    <StandardButton
                      title={"Set from the input file"}
                      enabled={(this.props.pixelSizeSource !== GeoOrthoPhotoPixelSizeSource.FROM_INPUT_FILE)}
                      customCssClass={styles.pixelSourceButton}
                      handleClick={() => {}}
                    />
                  )
                }

                <StandardButton
                  title={"Set from a TIFF World File"}
                  customCssClass={styles.pixelSourceButton}
                  handleClick={this.handleSetFromTiffWorldFileClick}
                />

            </div>
          </div>
        </SubSection>
      </>
    );

    // return (
    //   <>
    //     <SubSection title={"Pixel size"} tooltip={pixelSizeTooltip}>
    //
    //       <div className={styles.pixelSizeInfoAndTiffWorldButtonWrapper}>
    //         <div className={styles.pixelSizeInfo}>{pixelSizeFormattedInfo}</div>
    //
    //         {
    //           this.props.inputFileGeoOrthoPhotoContainsPixelSize &&
    //           (
    //             <StandardButton
    //               title={"Set from input file"}
    //               handleClick={() => {}}
    //             />
    //           )
    //         }
    //
    //         <StandardButton
    //           title={"Extract from TIFF World File"}
    //           handleClick={this.handleSetFromTiffWorldFileClick}
    //         />
    //
    //       </div>
    //
    //       <div>
    //         <div className={classNames(styles.PixelSize, styles.x)}>
    //           <div className={styles.pixelSizeAxis}>x:</div>
    //           <TextInput //ref={this._inputFileTextInputRef}
    //             value={String(this.props.pixelSize[0])}
    //             validateInput={this.validateInput}
    //             inputPurpose={TextInputPurpose.NUMBER}
    //             //maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
    //             handleChange={this.handleInputChangePixelSizeX}/>
    //         </div>
    //         <div className={styles.PixelSize}>
    //           <div className={styles.pixelSizeAxis}>y:</div>
    //           <TextInput //ref={this._inputFileTextInputRef}
    //             value={String(this.props.pixelSize[1])}
    //             validateInput={this.validateInput}
    //             inputPurpose={TextInputPurpose.NUMBER}
    //             //maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
    //             handleChange={this.handleInputChangePixelSizeY}/>
    //         </div>
    //       </div>
    //     </SubSection>
    //   </>
    // );

    // return (
    //   <>
    //     <SubSection title={"Pixel size (X)"}>
    //       <TextInput //ref={this._inputFileTextInputRef}
    //         value={String(this.props.pixelSize[0])}
    //         validateInput={this.validateInput}
    //         inputPurpose={TextInputPurpose.NUMBER}
    //         //maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
    //         handleChange={this.handleInputChangePixelSizeX}/>
    //     </SubSection>
    //
    //     <SubSection title={"Pixel size (Y)"}>
    //       <TextInput //ref={this._inputFileTextInputRef}
    //         value={String(this.props.pixelSize[1])}
    //         validateInput={this.validateInput}
    //         inputPurpose={TextInputPurpose.NUMBER}
    //         //maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
    //         handleChange={this.handleInputChangePixelSizeY}/>
    //     </SubSection>
    //   </>
    // );
  }
}

////////////////////////////////////////////////////////////////////////////////

// interface StateFromProps
// {
//   inputFileGeoOrthoPhoto: ReturnType<typeof inputFileGeoOrthoPhotoSelector>,
//   pixelSizeGeoOrthoPhoto: ReturnType<typeof pixelSizeGeoOrthoPhotoSelector>,
// }
//
// function mapStateToProps (state: DotconverterState): StateFromProps
// {
//   return {
//     inputFileGeoOrthoPhoto: inputFileGeoOrthoPhotoSelector (state),
//     pixelSizeGeoOrthoPhoto: pixelSizeGeoOrthoPhotoSelector (state),
//   };
// }
//
// interface DispatchFromProps
// {
//   changeInputFileGeoOrthoPhoto: typeof changeInputFileGeoOrthoPhoto,
//   changePixelSizeGeoOrthoPhoto: typeof changePixelSizeGeoOrthoPhoto,
//
//   changeGeoOrthoPhotoInputsValid: typeof changeGeoOrthoPhotoInputsValid,
// }
//
// function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
// {
//   return bindActionCreators (
//     {
//       changeInputFileGeoOrthoPhoto,
//       changePixelSizeGeoOrthoPhoto,
//       changeGeoOrthoPhotoInputsValid,
//     }, dispatch);
// }

type Props = /*StateFromProps & DispatchFromProps &*/ AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

//const GeoOrthoPhotoConversionOptionsContainer = connect(mapStateToProps, mapDispatchToProps)(GeoOrthoPhotoConversionOptions);

// @ts-ignore
const PixelSizeWithTranslation = withTranslation (null, {withRef: true})(PixelSize);

export {PixelSizeWithTranslation as PixelSize};
