import React, {
  ChangeEvent,
  Component,
  ReactElement,
  ReactEventHandler
} from "react";

import {bindActionCreators, Dispatch} from "redux";
import {connect} from "react-redux";

import {withRouter, RouteComponentProps} from "react-router";

import {withTranslation, WithTranslation} from "react-i18next";

import classNames from "classnames";

import {
  ConversionResultTypes,
  ConversionTypes,
  ConvertedModelInfo, ConvertedModelInfoUi,
  DotconverterState
} from "../../../store/state/types";

import styles from "./LastConvertedModelsInfos.module.scss";

import {Section} from "../../../components/Section/Section";
import {
  deleteAllLastConvertedModelInfo,
  deleteLastConvertedModelInfo
} from "./ducks/actions";
import {
  lastConvertedModelsInfosSelector,
} from "./ducks/selectors";
import {pointAttributesDefinitions} from "../PointCloudConversionOptions/InputFilePointCloud/ColumnFormat/constants";
import {
  lastConvertedModelsInfosUiSelector,
  pathExistenceInfoSelector
} from "../../../store/uncategorized/NonPersistentData/ducks/selectors";
import {
  changeLastConvertedModelInfoUi,
  changePathExistenceInfo
} from "../../../store/uncategorized/NonPersistentData/ducks/actions";

import iconRemoveSign from "../../../../../assets/images/icon-remove-sign.svg";
import iconBinImage from "../../../../../assets/images/icon-bin.svg";
import iconUseOptionsImage from "../../../../../assets/images/icon-sliders.svg";
import iconOpenDirectoryImage from "../../../../../assets/images/icon-folder.svg";
import iconRunImage from "../../../../../assets/images/icon-play.svg";
import arrowDownImage from "../../../../../assets/images/arrow-down.svg";
import iconPointCloudImage from "../../../../../assets/images/icon-pointcloud.svg";
import iconPhotoImage from "../../../../../assets/images/icon-photo.svg";
import iconCadImage from "../../../../../assets/images/icon-limitbox.svg";
import {ImageButton} from "../../../components/ImageButton/ImageButton";

import {shell} from "electron";
import path from "path";
import fse from "fs-extra";

import {toast} from "react-toastify";
import {ContextTooltipHelp} from "../../../components/TooltipHelp/ContextTooltipHelp/ContextTooltipHelp";
import {ActionButton} from "../../../components/ActionButton/ActionButton";
import {replaceConversion} from "../ducks/actions";
import {createOkCancelDialog} from "../../../other/ConfirmDialog/ConfirmDialog";
import {routes} from "../../../main/routes/routes";
import {
  changeInputFileWebAppPreview,
  changeNameWebAppPreview,
  changeOpenPreviewImmediately,
  changePreviousRoutePathWebAppPreview
} from "../../webAppPreview/WebAppPreviewOptions/ducks/actions";
import {
  getFormattedDateInLocaleStyle,
  getFormattedDurationTime
} from "../../../other/utils/timeUtils";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    // empty
  };

type AdditionalProps = WithTranslation & Partial<RouteComponentProps>;

////////////////////////////////////////////////////////////////////////////////

const ACTION_BUTTON_TOOLTIP_DELAY = [800, null] as [number,number];

class LastConvertedModelsInfos extends Component<Props>
{

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /////////////////////////////////////////////////////
  // INFO EXPANDING
  /////////////////////////////////////////////////////

  switchExpandState = (event: React.MouseEvent<HTMLElement>) =>
  {
    const modelUuid = event.currentTarget.dataset.key;

    const uiInfo = this.props.lastConvertedModelsInfosUi[modelUuid];

    if (!uiInfo)
    {
      console.error("UI info for converted model not available.");

      return;
    }

    this.props.changeLastConvertedModelInfoUi (modelUuid,
      {
        expanded: !uiInfo.expanded,
      }
    );
  };

  /////////////////////////////////////////////////////
  // ACTIONS
  /////////////////////////////////////////////////////

  /**
   * Runs an application with the model.
   *
   * For standalone model, it will execute its EXE file.
   * For web app model, it will execute its HTML file in the viewer preview
   * screen.
   */
  runConvertedModel = (event: React.MouseEvent<HTMLElement>) =>
  {
    const modelUuid = event.currentTarget.dataset.key;

    const convertedModelInfo: ConvertedModelInfo = this.props.lastConvertedModelsInfos[modelUuid];

    switch (convertedModelInfo.conversionOptions.conversionResultType)
    {
      case ConversionResultTypes.CONVERSION_ONLY:
      {
        throw new Error("Converted model has conversion only result, cannot run it.");
      }
        break;

      case ConversionResultTypes.WEB_APP:
      {
        if (checkIfRunnableFileExists (convertedModelInfo.conversionMetadata.runnableFileInOutputDirectory))
        {
          // "configure" variables in store which affect web app preview
          this.props.changeNameWebAppPreview (convertedModelInfo.modelInformation.modelTitle);
          this.props.changeInputFileWebAppPreview (convertedModelInfo.conversionMetadata.runnableFileInOutputDirectory);

          // this is important - it means that preview screen won't be actually
          // displayed when we redirect it to a while later, instead it opens
          // the web app right away
          this.props.changeOpenPreviewImmediately (true);

          // so the app returns to current screen when app preview is closed
          // (remember, we're not displaying viewer preview screen)
          this.props.changePreviousRoutePathWebAppPreview (this.props.history.location.pathname);

          // redirect to viewer preview screen
          this.props.history.push (routes.webAppPreview.path);
        }
      }
        break;

      case ConversionResultTypes.STANDALONE_APP:
      {
        if (checkIfRunnableFileExists (convertedModelInfo.conversionMetadata.runnableFileInOutputDirectory))
        {
          shell.openItem (convertedModelInfo.conversionMetadata.runnableFileInOutputDirectory);
        }
      }
        break;

      default:
      {
        throw new Error("Unknown conversion result type, cannot run it.");
      }
      break;
    }
  };

  /**
   * Opens the directory with the result of conversion.
   */
  openOutputDirectoryOfConvertedModel = (event: React.MouseEvent<HTMLElement>) =>
  {
    const modelUuid = event.currentTarget.dataset.key;

    const convertedModelInfo: ConvertedModelInfo = this.props.lastConvertedModelsInfos[modelUuid];

    if (checkIfOutputDirectoryExists (convertedModelInfo.modelInformation.outputDirectory))
    {
      shell.openItem (convertedModelInfo.modelInformation.outputDirectory);
    }
  };


  /**
   * Reuses conversion parameters of a previously converted model for the
   * current conversion.
   */
  reuseConversionParameters = (event: React.MouseEvent<HTMLElement>) =>
  {
    const modelUuid = event.currentTarget.dataset.key;

    const convertedModelInfo: ConvertedModelInfo = this.props.lastConvertedModelsInfos[modelUuid];

    const modelTitle = convertedModelInfo.modelInformation.modelTitle;

    createOkCancelDialog ({
      title: "Confirm reuse of parameters",
      message: <span>Do you really want to use conversion parameters of the <span className={classNames("monospaced", "yellowText")}>{modelTitle}</span> model for the current conversion? This action cannot be reversed (current conversion parameters will be lost).</span>,
      okCallback: () =>
      {
        this.props.replaceConversion (convertedModelInfo);
      },
    });
  };

  /**
   * Deletes the directory with the model.
   */
  deleteConvertedModel = (event: React.MouseEvent<HTMLElement>) =>
  {
    const modelUuid = event.currentTarget.dataset.key;

    const convertedModelInfo: ConvertedModelInfo = this.props.lastConvertedModelsInfos[modelUuid];

    const modelDirectory = convertedModelInfo.modelInformation.outputDirectory;

    if (fse.pathExistsSync (modelDirectory))
    {
      createOkCancelDialog ({
        title: "Confirm deletion",
        message: <span>Do you really want to delete <span className={classNames("monospaced", "yellowText")}>{modelDirectory}</span>? This action cannot be reversed. Note that even after deletion of the model, it will remain in list of converted models and you will be able to see or re-use its conversion parameters.</span>,
        okCallback: () =>
              {
                // TODO maybe delete only if size of folder is same as was after conversion? To prevent accidentally deleting models where some important data may have been added???
                console.log("TODO DELETE");
              },
      });
    }
    else
    {
      toast.error(`Cannot delete from disk - directory '${modelDirectory}' not found. It was either moved elsewhere or already deleted.`);

      return false;
    }
  };

  /**
   * Deletes the model's entry in the last converted models history.
   */
  deleteModelFromLastConvertedList = (event: React.MouseEvent<HTMLElement>) =>
  {
    const modelUuid = event.currentTarget.dataset.key;

    const convertedModelInfo: ConvertedModelInfo = this.props.lastConvertedModelsInfos[modelUuid];

    const modelTitle = convertedModelInfo.modelInformation.modelTitle;

    createOkCancelDialog ({
      title: "Confirm removal",
      message: <span>Do you really want to remove <span className={classNames("monospaced", "yellowText")}>{modelTitle}</span> from the history of converted models? This action cannot be reversed. Note that the model will still stay on the disk.</span>,
      okCallback: () =>
      {
        this.props.deleteLastConvertedModelInfo (modelUuid);
      },
    });
  };

  //////////////////////////////////////////////////////////////////////////////
  // MISC
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Checks existence of filepaths to model directories and model runnable files.
   */
  private async _findOutConvertedModelsPathsExistenceInfo()
  {
    for (const convertedModelInfo of Object.values (this.props.lastConvertedModelsInfos))
    {
      const directoryPath = convertedModelInfo.modelInformation.outputDirectory;
      if (directoryPath)
      {
        const directoryExists = await fse.pathExists (directoryPath);

        this.props.changePathExistenceInfo (directoryPath, directoryExists);
      }

      const runnableFilePath = convertedModelInfo.conversionMetadata.runnableFileInOutputDirectory;
      if (runnableFilePath)
      {
        const runnableFileExists = await fse.pathExists (runnableFilePath);

        this.props.changePathExistenceInfo (runnableFilePath, runnableFileExists);
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE
  //////////////////////////////////////////////////////////////////////////////

  async componentDidMount()
  {
    // Note: if we for example delete some directory after the component has
    // mounted, it won't be reflected in the UI, but whatever, that's not
    // important that much because when the user tries to open such directory,
    // a warning will be displayed that directory cannot be opened.
    await this._findOutConvertedModelsPathsExistenceInfo();
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {t} = this.props;

    // don't display anything at all if the history is empty
    if (Object.keys(this.props.lastConvertedModelsInfos).length === 0)
    {
      return null;
    }

    const conversionTypeImages = getConversionTypeImages (t);

    const conversionHistory = (
      <div className={classNames (styles.allModelsInfos)}>
        {
          Object.values (this.props.lastConvertedModelsInfos)
                .map ((convertedModelInfo: ConvertedModelInfo) =>
                {
                  const modelUuid = convertedModelInfo.modelInformation.modelUuid;

                  let uiInfo = this.props.lastConvertedModelsInfosUi[modelUuid];
                  if (!uiInfo)
                  {
                    console.error("UI info for converted model not available.");

                    uiInfo = {} as ConvertedModelInfoUi;
                  }

                  const compactInfo = (
                    <div className={classNames (styles.compactInfo)}>
                      <div className={classNames (styles.compactInfoText)}
                           data-key={modelUuid}
                           onClick={this.switchExpandState}>
                        <div className={styles.expandFullInfo}>
                          <img src={arrowDownImage}
                               className={classNames ({[styles.expanded]: uiInfo.expanded})}/>
                        </div>

                        <div className={classNames (styles.title)}>
                          {convertedModelInfo.modelInformation.modelTitle}
                        </div>

                        {renderConversionTypeImages (conversionTypeImages, convertedModelInfo.conversionOptions.conversionType)}

                        {renderFormattedDate (convertedModelInfo.conversionMetadata.conversionStartDate)}

                      </div>
                      {
                        renderCompactInfoActions (convertedModelInfo, this)
                      }
                    </div>
                  );

                  return (
                    <div className={styles.rowGroup} key={modelUuid}>
                      {compactInfo}
                      {
                        uiInfo.expanded && (
                          <>
                            <div className={styles.parametersCaption}>Conversion parameters</div>
                            <div className={styles.table}>
                              <div className={styles.body}>
                                <div
                                  className={classNames (styles.row)}
                                  key={modelUuid}>
                                  {renderModelInfo (convertedModelInfo)}
                                  {renderPointCloudInfo (convertedModelInfo)}
                                  {renderCadInfo (convertedModelInfo)}
                                </div>
                              </div>
                            </div>
                          </>
                        )
                      }
                    </div>
                  );
                })
        }
      </div>
    );

    return (
      <Section sectionTitle="History of converted models">
        {conversionHistory}
      </Section>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////
// RENDER HELPERS
////////////////////////////////////////////////////////////////////////////////

/**
 * Renders a row into a table with expanded info about a model. If you call
 * the function without arguments, you can use such row as a visual vertical
 * space (good for separating e.g. point cloud and CAD parameters).
 *
 * @param cellKey     name of the info record (e.g. "Output directory")
 * @param cellValue   value of the info record (e.g. "C:/app/output")
 */
function renderExpandedInfoRow (cellKey?: string, cellValue?: string)
{
  const rowUsedAsVisualVerticalSpace = !cellKey && !cellKey;

  const cellKeyToDisplay = cellKey ? cellKey + ":" : <>&nbsp;</>;

  return (
    <div className={classNames (styles.row, {[styles.rowUsedAsVisualVerticalSpace]: rowUsedAsVisualVerticalSpace})}>
      <div
        className={classNames (styles.cell, styles.expandedFullInfoCellKey)}>{cellKeyToDisplay}
      </div>
      <div
        className={classNames (styles.cell, styles.expandedFullInfoCellValue)}>{cellValue}</div>
    </div>
  );
}

/**
 * @see renderExpandedInfoRow
 */
function renderVisualVerticalSpaceBetweenExpandedInfoRows()
{
  return renderExpandedInfoRow();
}

/**
 * Returns a dictionary (conversion type -> markup with image for conversion type).
 *
 * It must be done like this, i.e. we have to call this function from .render()
 * and pass translation function. The .conversionTypeImages cannot be defined
 * normally since then when translation language changes, this change wouldn't
 * be reflected.
 *
 * @see renderConversionTypeImages
 *
 * @param   t   i18n translation function
 */
function getConversionTypeImages (t: WithTranslation["t"])
{
  const conversionTypeImages: {[conversionType in ConversionTypes]: ReactElement} =
    {
      [ConversionTypes.POINTCLOUD]:
        <ContextTooltipHelp content={t("common:tooltips.pointCloud")} key="pointcloud">
          <img src={iconPointCloudImage}  />
        </ContextTooltipHelp>
      ,
      [ConversionTypes.CAD]:
        <ContextTooltipHelp content={t("common:tooltips.cad")} key="cad" >
          <img src={iconCadImage} />
        </ContextTooltipHelp>,
      [ConversionTypes.GEO_ORTHO_PHOTO]:
        <ContextTooltipHelp content={t("common:tooltips.geoorthophoto")} key="geoorthophoto">
          <img src={iconPhotoImage} />
        </ContextTooltipHelp>,
    };

  return conversionTypeImages;
}

/**
 * Renders element with images that indicate which conversion types the model
 * has (i.e. if the converted model has CAD and point cloud, then the element
 * will contain CAD icon and point cloud icon).
 */
function renderConversionTypeImages (conversionTypeImages: ReturnType<typeof getConversionTypeImages>, conversionTypes: ConvertedModelInfo["conversionOptions"]["conversionType"]): ReactElement
{
  const conversionTypeImagesToUse: ReactElement[] = [];
  Object.keys (conversionTypes).forEach (convType =>
  {
    if (conversionTypes[convType])
    {
      conversionTypeImagesToUse.push (conversionTypeImages[convType]);
    }
  });

  return (
      <div className={styles.conversionTypeImages}>
        {
          conversionTypeImagesToUse.map (ImageElem =>
          {
            return ImageElem;
          })
        }
      </div>
    );
}

function renderFormattedDate (dateAsNumber: number): ReactElement
{
  return (
    <div className={classNames (styles.date)}>{getFormattedDateInLocaleStyle (dateAsNumber)}</div>
  );
}



/**
 * Renders info actions (buttons for running the app, opening output directory etc.).
 */
function renderCompactInfoActions (convertedModelInfo: ConvertedModelInfo, component: LastConvertedModelsInfos)
{
  const modelUuid = convertedModelInfo.modelInformation.modelUuid;
  const outputDirectory = convertedModelInfo.modelInformation.outputDirectory;
  const conversionResultType = convertedModelInfo.conversionOptions.conversionResultType;
  const runnableFileInOutputDirectory = convertedModelInfo.conversionMetadata.runnableFileInOutputDirectory;

  const t = component.props.t;

  const directoryExistenceInfo = component.props.pathExistenceInfo[outputDirectory];
  const directoryExists = (typeof directoryExistenceInfo === "undefined") ? true : directoryExistenceInfo;

  const isModelOfRunnableType = [ConversionResultTypes.WEB_APP, ConversionResultTypes.STANDALONE_APP].includes (conversionResultType);

  const runnableFileExistenceInfo = component.props.pathExistenceInfo[runnableFileInOutputDirectory];
  const runnableFileExists = runnableFileInOutputDirectory && (typeof runnableFileExistenceInfo === "undefined") ? true : runnableFileExistenceInfo;

  return (
    <div
      className={classNames (styles.compactInfoActions)}>
      {
        isModelOfRunnableType && (
          <ContextTooltipHelp content={t("common:tooltips.runApp")} delay={ACTION_BUTTON_TOOLTIP_DELAY}>
            <ActionButton
              data-key={modelUuid}
              imageUrl={iconRunImage}
              additionalButtonCssClass={!runnableFileExists && styles.inactiveActionButton}
              handleClick={component.runConvertedModel} />
          </ContextTooltipHelp>
        )
      }
      <ContextTooltipHelp content={isModelOfRunnableType ? t("common:tooltips.openRunnableModelDirectory") : t("common:tooltips.openModelDirectory")} delay={ACTION_BUTTON_TOOLTIP_DELAY}>
        <ActionButton
          data-key={modelUuid}
          imageUrl={iconOpenDirectoryImage}
          additionalButtonCssClass={!directoryExists && styles.inactiveActionButton}
          handleClick={component.openOutputDirectoryOfConvertedModel} />
      </ContextTooltipHelp>

      <ContextTooltipHelp content={t("common:tooltips.useConversionOptions")} delay={ACTION_BUTTON_TOOLTIP_DELAY}>
        <ActionButton
          data-key={modelUuid}
          imageUrl={iconUseOptionsImage}
          handleClick={component.reuseConversionParameters} />
      </ContextTooltipHelp>

      <div className={styles.deleteButtons} >
        <ContextTooltipHelp content={t("common:tooltips.delete")} delay={ACTION_BUTTON_TOOLTIP_DELAY}>
          <ActionButton
            data-key={modelUuid}
            // customButtonCssClass={styles.deleteActionButton}
            additionalButtonCssClass={!directoryExists && styles.inactiveActionButton}
            imageUrl={iconBinImage}
            handleClick={component.deleteConvertedModel} />
        </ContextTooltipHelp>

        <ContextTooltipHelp content={t("common:tooltips.removeFromListOfConvertedModels")} delay={ACTION_BUTTON_TOOLTIP_DELAY}>
          <ActionButton
            data-key={modelUuid}
            //customButtonCssClass={styles.deleteActionButton}
            imageUrl={iconRemoveSign}
            handleClick={component.deleteModelFromLastConvertedList} />
        </ContextTooltipHelp>
      </div>
    </div>
  );
}

function renderModelInfo (convertedModelInfo: ConvertedModelInfo): ReactElement
{
  return (
    <>
      {renderExpandedInfoRow ("Model name", convertedModelInfo.modelInformation.modelName)}
      {renderExpandedInfoRow ("Output directory", convertedModelInfo.modelInformation.outputDirectory)}
      {renderExpandedInfoRow ("Total conversion time", getFormattedDurationTime (convertedModelInfo.conversionMetadata.conversionDuration.totalConversionDuration))}
    </>
  );
}

function renderPointCloudInfo (convertedModelInfo: ConvertedModelInfo): ReactElement
{
  if (!convertedModelInfo.pointCloudConversionOptions)
  {
    return null;
  }

  // Render point cloud conversion duration only if there are more conversion
  // types in the model, e.g. we have converted CAD as well. Otherwise, the
  // information about total conversion duration renderModelInfo() suffices.
  const renderConversionDuration = (countConversionTypesInConvertedModelInfo(convertedModelInfo) > 1);

  return (
    <>
      {renderVisualVerticalSpaceBetweenExpandedInfoRows()}
      {renderExpandedInfoRow ("Input point cloud", convertedModelInfo.pointCloudConversionOptions.inputFilePointCloud)}
      {convertedModelInfo.pointCloudConversionOptions.columnFormat && renderExpandedInfoRow ("Column format", convertedModelInfo.pointCloudConversionOptions.columnFormat)}
      {renderConversionDuration && renderExpandedInfoRow ("Conversion time", getFormattedDurationTime (convertedModelInfo.conversionMetadata.conversionDuration.pointCloudConversionDuration))}
    </>
  );
}

/**
 * Counts number of conversion types in the model info. For example, if the model
 * consists of point cloud and CAD, then it will be 2.
 */
const countConversionTypesInConvertedModelInfo = (convertedModelInfo: ConvertedModelInfo) =>
  Object.values (convertedModelInfo.conversionOptions.conversionType)
        // convert true to 1, falsy values to 0
        .map (bool => Number (bool))
        .reduce ((acc,val) => acc + val, 0);

function renderCadInfo (convertedModelInfo: ConvertedModelInfo): ReactElement
{
  const hasCadInfo = Boolean (convertedModelInfo.cadConversionOptions.inputFileCad);

  if (!hasCadInfo)
  {
    return null;
  }

  const renderConversionDuration = (countConversionTypesInConvertedModelInfo(convertedModelInfo) > 1);

  return (
    <>
      {renderVisualVerticalSpaceBetweenExpandedInfoRows()}
      {renderExpandedInfoRow ("Input CAD", convertedModelInfo.cadConversionOptions.inputFileCad)}
      {renderConversionDuration && renderExpandedInfoRow ("Conversion time", getFormattedDurationTime (convertedModelInfo.conversionMetadata.conversionDuration.cadConversionDuration))}
    </>
  );
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Checks if the "runnable file" (HTML or EXE) exists. If not, a notification
 * is displayed warning about the fact that nothing will be run.
 *
 * @param runnableFilePath    path to the runnable file (e.g. path to HTML or EXE)
 */
function checkIfRunnableFileExists (runnableFilePath: string)
{
  if (fse.pathExistsSync (runnableFilePath))
  {
    return true;
  }
  else
  {
    toast.error(`Cannot run the app - file '${runnableFilePath}' not found.`);

    return false;
  }
}

/**
 * Checks if the output directory exists. If not, a notification
 * is displayed warning about the fact that it cannot be opened.
 *
 * @param outputDirectory   path to the directory (output directory of conversion)
 */
function checkIfOutputDirectoryExists (outputDirectory: string)
{
  if (fse.pathExistsSync (outputDirectory))
  {
    return true;
  }
  else
  {
    toast.error(`Cannot open the directory - '${outputDirectory}' not found.`);

    return false;
  }
}

////////////////////////////////////////////////////////////////////////////////

interface StateFromProps
{
  lastConvertedModelsInfos: ReturnType<typeof lastConvertedModelsInfosSelector>,
  lastConvertedModelsInfosUi: ReturnType<typeof lastConvertedModelsInfosUiSelector>,
  pathExistenceInfo: ReturnType<typeof pathExistenceInfoSelector>,
}

function mapStateToProps (state: DotconverterState): StateFromProps
{
  return {
    lastConvertedModelsInfos: lastConvertedModelsInfosSelector (state),
    lastConvertedModelsInfosUi: lastConvertedModelsInfosUiSelector (state),
    pathExistenceInfo: pathExistenceInfoSelector (state),
  };
}

interface DispatchFromProps
{
  deleteLastConvertedModelInfo: typeof deleteLastConvertedModelInfo,
  deleteAllLastConvertedModelInfo: typeof deleteAllLastConvertedModelInfo,
  changeLastConvertedModelInfoUi: typeof changeLastConvertedModelInfoUi,
  changePathExistenceInfo: typeof changePathExistenceInfo,
  replaceConversion: typeof replaceConversion,

  changeInputFileWebAppPreview: typeof changeInputFileWebAppPreview,
  changeNameWebAppPreview: typeof changeNameWebAppPreview,
  changePreviousRoutePathWebAppPreview: typeof changePreviousRoutePathWebAppPreview,
  changeOpenPreviewImmediately: typeof changeOpenPreviewImmediately,
}

function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
{
  return bindActionCreators (
    {
      deleteLastConvertedModelInfo,
      deleteAllLastConvertedModelInfo,
      changeLastConvertedModelInfoUi,
      changePathExistenceInfo,
      replaceConversion,

      changeInputFileWebAppPreview,
      changeNameWebAppPreview,
      changePreviousRoutePathWebAppPreview,
      changeOpenPreviewImmediately,
    }, dispatch);
}

type Props = Partial<StateFromProps> & DispatchFromProps & AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const LastConvertedModelsInfosContainerHOC = withTranslation (null, {withRef: true})(LastConvertedModelsInfos);

const LastConvertedModelsInfosContainer = connect(mapStateToProps, mapDispatchToProps)(LastConvertedModelsInfosContainerHOC);

// @ts-ignore I have no clue how to make TS shut up about incorrect type
const LastConvertedModelsInfosContainerWithRouter = withRouter (LastConvertedModelsInfosContainer);

//export {LastConvertedModelsInfosContainer as LastConvertedModelsInfos};
export {LastConvertedModelsInfosContainerWithRouter as LastConvertedModelsInfos};
