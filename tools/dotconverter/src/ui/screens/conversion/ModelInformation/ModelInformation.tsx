import React, {Component} from "react";
import ReactDOM from "react-dom";

import {bindActionCreators, Dispatch} from "redux";
import {connect} from "react-redux";

import {
  DotconverterState
} from "../../../store/state/types";
import {
  changeModelName, changeModelTitle, changeModelUuid,
  changeOutputDirectory
} from "./ducks/actions";
import {
  modelNameSelector,
  modelTitleSelector,
  outputDirectorySelector
} from "./ducks/selectors";

import {OutputDirectory} from "./OutputDirectory/OutputDirectory";
import {ModelTitle} from "./ModelTitle/ModelTitle";
import {ModelName} from "./ModelName/ModelName";
import {Section} from "../../../components/Section/Section";
import {changeConversionInputsValid} from "../ValidInputs/ducks/actions";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    // possibly some other props not related to redux state
  };



/**
 * Section with general information about the "model", such as its name
 * and - most importantly - output directory for the converted files.
 *
 * Note: We consider the term "model" to be either a converted CAD, a converted
 * point cloud, or combination of both.
 */
class ModelInformation extends Component<Props, {}>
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
    return (
      <Section sectionTitle="Model information">
        <ModelName modelName={this.props.modelName}
                   changeModelName={this.props.changeModelName}
                   changeConversionInputsValid={this.props.changeConversionInputsValid}
        />

        <ModelTitle modelTitle={this.props.modelTitle}
                    changeModelTitle={this.props.changeModelTitle}
                    changeConversionInputsValid={this.props.changeConversionInputsValid}
        />
        <OutputDirectory outputDirectory={this.props.outputDirectory}
                         changeConversionInputsValid={this.props.changeConversionInputsValid}
                         changeOutputDirectory={this.props.changeOutputDirectory}/>
      </Section>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

interface StateFromProps
{
  modelName: ReturnType<typeof modelNameSelector>,
  modelTitle: ReturnType<typeof modelTitleSelector>,
  outputDirectory: ReturnType<typeof outputDirectorySelector>,
}

function mapStateToProps (state: DotconverterState): StateFromProps
{
  return {
    modelName: modelNameSelector (state),
    modelTitle: modelTitleSelector (state),
    outputDirectory: outputDirectorySelector (state),
  };
}

interface DispatchFromProps
{
  changeModelUuid: typeof changeModelUuid;
  changeModelName: typeof changeModelName;
  changeModelTitle: typeof changeModelTitle;
  changeOutputDirectory: typeof changeOutputDirectory;

  changeConversionInputsValid: typeof changeConversionInputsValid;
}

function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
{
  return bindActionCreators (
    {
      changeModelUuid,
      changeModelName,
      changeModelTitle,
      changeOutputDirectory,
      changeConversionInputsValid,
    }, dispatch);
}

type Props = StateFromProps & DispatchFromProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const ModelInformationContainer = connect(mapStateToProps, mapDispatchToProps)(ModelInformation);

export {ModelInformationContainer as ModelInformation};
