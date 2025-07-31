import React, {ChangeEvent, Component} from "react";

import {bindActionCreators, Dispatch} from "redux";
import {connect} from "react-redux";

import {withTranslation, WithTranslation} from "react-i18next";

import {
  DotconverterState
} from "../../../store/state/types";
import {
  inputFileCadSelector
} from "./ducks/selectors";
import {changeInputFileCad} from "./ducks/actions";

import {Section} from "../../../components/Section/Section";
import {changeCadInputsValid} from "../ValidInputs/ducks/actions";
import {SubSection} from "../../../components/SubSection/SubSection";
import {InputFile} from "../../../components/InputFile/InputFile";
import {
  electronIpcDialogs, supportedCadFileFormats
} from "../../../../other/constants";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {

  };

type AdditionalProps = Partial<WithTranslation>;

/**
 * Represents section with conversion options for a CAD file.
 */
class CadConversionOptions extends Component<Props, {}>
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
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {t} = this.props;

    return (
      <Section sectionTitle="CAD conversion">
        <SubSection title="Input file">
          <InputFile
            inputFile={this.props.inputFileCad}
            changeInputFile={this.props.changeInputFileCad}
            changeInputsValid={this.props.changeCadInputsValid}
            electronIpcDialogForSelectingFileFromDisk={electronIpcDialogs.OPEN_CAD_FILE_DIALOG}
            supportedFileFormats={supportedCadFileFormats}
            dragAndDropTooltipContent={t("common:tooltips.dragAndDropCad")}
          />
        </SubSection>
      </Section>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

interface StateFromProps
{
  inputFileCad: ReturnType<typeof inputFileCadSelector>,
}

function mapStateToProps (state: DotconverterState): StateFromProps
{
  return {
    inputFileCad: inputFileCadSelector (state),
  };
}

interface DispatchFromProps
{
  changeInputFileCad: typeof changeInputFileCad;

  changeCadInputsValid: typeof changeCadInputsValid;
}

function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
{
  return bindActionCreators (
    {
      changeInputFileCad,
      changeCadInputsValid,
    }, dispatch);
}

type Props = StateFromProps & DispatchFromProps & AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const CadConversionOptionsContainer = connect(mapStateToProps, mapDispatchToProps)(CadConversionOptions);

// @ts-ignore
const CadConversionOptionsContainerWithTranslation = withTranslation (null, {withRef: true})(CadConversionOptionsContainer);

export {CadConversionOptionsContainerWithTranslation as CadConversionOptions};
