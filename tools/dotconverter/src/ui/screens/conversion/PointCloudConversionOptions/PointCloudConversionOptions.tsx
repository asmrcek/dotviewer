import React, {Component, RefObject} from "react";

import {bindActionCreators, Dispatch} from "redux";
import {connect} from "react-redux";

import {withTranslation, WithTranslation} from "react-i18next";

import path from "path";

import {
  DotconverterState
} from "../../../store/state/types";
import {
  columnFormatSelector,
  inputFilePointCloudSelector
} from "./ducks/selectors";
import {changeColumnFormat, changeInputFilePointCloud} from "./ducks/actions";

import {Section} from "../../../components/Section/Section";
import {changePointCloudInputsValid} from "../ValidInputs/ducks/actions";
import {
  electronIpcDialogs,
  supportedPointCloudFileFormats
} from "../../../../other/constants";
import {SubSection} from "../../../components/SubSection/SubSection";
import {InputFile} from "../../../components/InputFile/InputFile";
import {ColumnFormat} from "./InputFilePointCloud/ColumnFormat/ColumnFormat";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {

  };

type AdditionalProps = Partial<WithTranslation>;

/**
 * Represents section with conversion options for a point cloud file.
 *
 * Also if the input point cloud file is plain text, it displays component for
 * specification of column format of that file.
 */
class PointCloudConversionOptions extends Component<Props, {}>
{
  private readonly _columnFormatComponentRef: RefObject<ColumnFormat> = React.createRef();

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
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {t} = this.props;

    const inputFileName = this.props.inputFilePointCloud;

    // e.g. "txt" (without the leading dot)
    const inputFileFormat = inputFileName && path.extname (inputFileName).substring (1).toLowerCase();

    const displayColumnFormatComponent = inputFileFormat && (inputFileFormat === "txt");

    return (
        <Section sectionTitle="Point cloud conversion">
          <SubSection title="Input file">
            <InputFile
              inputFile={this.props.inputFilePointCloud}
              changeInputFile={this.props.changeInputFilePointCloud}
              changeInputsValid={this.props.changePointCloudInputsValid}
              electronIpcDialogForSelectingFileFromDisk={electronIpcDialogs.OPEN_POINTCLOUD_FILE_DIALOG}
              supportedFileFormats={supportedPointCloudFileFormats}
              dragAndDropTooltipContent={t("common:tooltips.dragAndDropPointCloud")}
            />
          </SubSection>
          {
            displayColumnFormatComponent &&
            <ColumnFormat columnFormat={this.props.columnFormat}
                          changeColumnFormat={this.props.changeColumnFormat}
                          changePointCloudInputsValid={this.props.changePointCloudInputsValid}
                          ref={this._columnFormatComponentRef}/>
          }
        </Section>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

interface StateFromProps
{
  inputFilePointCloud: ReturnType<typeof inputFilePointCloudSelector>,
  columnFormat: ReturnType<typeof columnFormatSelector>,
}

function mapStateToProps (state: DotconverterState): StateFromProps
{
  return {
    inputFilePointCloud: inputFilePointCloudSelector (state),
    columnFormat: columnFormatSelector (state),
  };
}

interface DispatchFromProps
{
  changeInputFilePointCloud: typeof changeInputFilePointCloud;
  changeColumnFormat: typeof changeColumnFormat;

  changePointCloudInputsValid: typeof changePointCloudInputsValid;
}

function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
{
  return bindActionCreators (
    {
      changeInputFilePointCloud,
      changeColumnFormat,
      changePointCloudInputsValid,
    }, dispatch);
}

type Props = StateFromProps & DispatchFromProps & AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const PointCloudConversionOptionsContainer = connect(mapStateToProps, mapDispatchToProps)(PointCloudConversionOptions);

// @ts-ignore
const PointCloudConversionOptionsContainerWithTranslation = withTranslation (null, {withRef: true})(PointCloudConversionOptionsContainer);

export {PointCloudConversionOptionsContainerWithTranslation as PointCloudConversionOptions};
