import React, {Component} from "react";
import {bindActionCreators, Dispatch} from "redux";
import {connect} from "react-redux";

import {withTranslation, WithTranslation} from "react-i18next";

import {
  ConversionTypes,
  DotconverterState
} from "../../../store/state/types";

import {Section} from "../../../components/Section/Section";
import {LogOutput} from "./LogOutput/LogOutput";

import {
  cadInputsValidSelector, conversionInputsValidSelector,
  pointCloudInputsValidSelector
} from "../ValidInputs/ducks/selectors";
import {conversionTypeSelector} from "../ConversionOptions/ducks/selectors";
import {LaunchButton} from "../../../components/LaunchButton/LaunchButton";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    conversionInProgress: boolean,

    launchConversion: Function,

    setLogOutputComponentRef: (element) => void,
  };

type AdditionalProps = WithTranslation;

/**
 * Represents section for controlling the whole conversion, i.e. we can execute
 * the conversion from here, examine conversion log and so on.
 */
class ConversionControl extends Component<Props, {}>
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
    const {t, i18n} = this.props;

    // FIXME add orto photo inputs validity

    let launchButtonEnabled: boolean = (
      (this.props.conversionType[ConversionTypes.POINTCLOUD] ? this.props.pointCloudInputsValid : true) &&
      (this.props.conversionType[ConversionTypes.CAD] ? this.props.cadInputsValid : true)
    );

    // don't enable launch button if conversion in progress
    launchButtonEnabled = launchButtonEnabled && !this.props.conversionInProgress;

    return (
      <Section sectionTitle={t("common:headerCaptions.conversionControl")}>
        <LaunchButton enabled={launchButtonEnabled}
                      launchCallback={this.props.launchConversion}
                      errorMessageWhenDisabled={t("common:validationErrors.conversionValidationError")}
        >{t("common:buttons.convert")}</LaunchButton>

        <LogOutput title={t("common:headerCaptions.conversionLog")}
                   pathToFolderWhereToSaveLog="./conversion_logs/"
                   ref={this.props.setLogOutputComponentRef}
                   conversionInProgress={this.props.conversionInProgress}
        />
      </Section>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

interface StateFromProps
{
  conversionInputsValid: ReturnType<typeof conversionInputsValidSelector>,
  pointCloudInputsValid: ReturnType<typeof pointCloudInputsValidSelector>,
  cadInputsValid: ReturnType<typeof cadInputsValidSelector>,
  conversionType: ReturnType<typeof conversionTypeSelector>,
}

function mapStateToProps (state: DotconverterState): StateFromProps
{
  return {
    conversionInputsValid: conversionInputsValidSelector (state),
    pointCloudInputsValid: pointCloudInputsValidSelector (state),
    cadInputsValid: cadInputsValidSelector (state),
    conversionType: conversionTypeSelector (state),
  };
}

interface DispatchFromProps
{
  //changeModelUuid: typeof changeModelUuid;
}

function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
{
  return {};

  // return bindActionCreators (
  //   {
  //     changeModelUuid,
  //   }, dispatch);
}

// (note: StateFromProps made <Partial> because of @types/react-redux bug that
// forces us to pass those props when connected component is used in JSX
// even though they're obtained through Redux)
type Props = Partial<StateFromProps> & DispatchFromProps & AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

// FIXME: When using connected component in JSX, the TypeScript will complain with TS2379 error.
//        It will complain about missing props from StateFromProps. It's an error
//        in react-redux types and as of now (May 2019, @types/react-redux 7.0.9),
//        it seems we cannot do anything about it.
//        See the following related links for more info:
//          https://github.com/DefinitelyTyped/DefinitelyTyped/issues/16990
//          https://github.com/DefinitelyTyped/DefinitelyTyped/issues/32899
//          https://stackoverflow.com/questions/54574716/react-redux-connect-issues-with-ownprops-typescript
//        A hacky "solution" I accidentally discovered is making StateFromProps partial, i.e. doing "type Props = Partial<StateFromProps> & DispatchFromProps & OwnProps;"
//          However, I don't know if this won't fuck up something.



const ConversionControlHOC = withTranslation (null, {withRef: true})(ConversionControl);

const ConversionControlContainer = connect<StateFromProps, DispatchFromProps, OwnProps>(mapStateToProps, mapDispatchToProps, null)(ConversionControlHOC);

export {ConversionControlContainer as ConversionControl};
