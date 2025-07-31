import React, {Component} from "react";

import {withTranslation, WithTranslation} from "react-i18next";

import {
  TextInput,
  TextInputProps, TextInputPurpose
} from "../../../../components/TextInput/TextInput";
import {SubSection} from "../../../../components/SubSection/SubSection";
import {modelNameSelector} from "../ducks/selectors";
import {changeModelName} from "../ducks/actions";
import {changeConversionInputsValid} from "../../ValidInputs/ducks/actions";
import {validateForSafeName} from "../../../../../other/validation/validationUtils";

import {InlineTooltipHelp} from "../../../../components/TooltipHelp/InlineTooltipHelp/InlineTooltipHelp";
import {MAX_USER_INPUT_TEXT_NAMES_CHARS} from "../../../../main/constants";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    modelName: ReturnType<typeof modelNameSelector>,

    changeModelName: typeof changeModelName,
    changeConversionInputsValid: typeof changeConversionInputsValid,
  };

type AdditionalProps = WithTranslation;

/**
 * Component that is used for displaying and specifying name of the (converted)
 * model. The difference between model name and title is that name is used for
 * internal code and identification purposes, title is used for
 * "display" purposes.
 */
class ModelName extends Component<Props, {}>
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
  // VALIDATION
  //////////////////////////////////////////////////////////////////////////////

  validateModelName: TextInputProps["validateInput"] = (value: string) =>
  {
    const isValid = validateForSafeName (value);

    return {
      isValid: isValid,
      errorMessage: isValid ? undefined : "Model name must be specified.",
      callback: () =>
      {
        this.props.changeConversionInputsValid (isValid);
      }
    };
  };

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleModelNameChange: TextInputProps["handleChange"] = (newValue: string) =>
  {
    this.props.changeModelName (newValue);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {t} = this.props;

    return (
      <SubSection title="Model name">
        <TextInput
          handleChange={this.handleModelNameChange}
          validateInput={this.validateModelName}
          value={this.props.modelName}
          maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
          inputPurpose={TextInputPurpose.NAME}
          tooltip={
            <InlineTooltipHelp
              content={t("common:tooltips.modelName")}
            />
          }
        />
      </SubSection>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

type Props = AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const ModelNameHOC = withTranslation (null, {withRef: true})(ModelName);

export {ModelNameHOC as ModelName};
