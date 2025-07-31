import React, {Component, RefObject} from "react";
import ReactDOM from "react-dom";

import {
  TextInput,
  TextInputProps, TextInputPurpose
} from "../../../../components/TextInput/TextInput";
import {SubSection} from "../../../../components/SubSection/SubSection";
import {modelTitleSelector} from "../ducks/selectors";
import {changeModelTitle} from "../ducks/actions";
import {changeConversionInputsValid} from "../../ValidInputs/ducks/actions";
import {MAX_USER_INPUT_TEXT_NAMES_CHARS} from "../../../../main/constants";
import {
  InlineTooltipHelp
} from "../../../../components/TooltipHelp/InlineTooltipHelp/InlineTooltipHelp";
import {withTranslation, WithTranslation} from "react-i18next";

////////////////////////////////////////////////////////////////////////////////

type ModelTitleProps =
  {
    modelTitle: ReturnType<typeof modelTitleSelector>,

    changeModelTitle: typeof changeModelTitle,
    changeConversionInputsValid: typeof changeConversionInputsValid,
  };

type AdditionalProps = WithTranslation;

type Props = AdditionalProps & ModelTitleProps;

/**
 * Component used for displaying and specifying model title.
 */
class ModelTitle extends Component<Props, {}>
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

  validateModelTitle: TextInputProps["validateInput"] = (value: string) =>
  {
    // we consider title valid if value isn't empty
    const isValid = Boolean (value);

    return {
      isValid: isValid,
      errorMessage: isValid ? undefined : "Model title must be specified.",
      callback: () =>
      {
        this.props.changeConversionInputsValid (isValid);
      }
    };
  };

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleModelTitleChange: TextInputProps["handleChange"] = (newValue: string) =>
  {
    this.props.changeModelTitle (newValue);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const {t} = this.props;

    return (
      <SubSection title="Model title">
        <TextInput
          handleChange={this.handleModelTitleChange}
          validateInput={this.validateModelTitle}
          value={this.props.modelTitle}
          maxCharLength={MAX_USER_INPUT_TEXT_NAMES_CHARS}
          inputPurpose={TextInputPurpose.NAME}
          tooltip={
            <InlineTooltipHelp
              content={t("common:tooltips.modelTitle")}
            />
          }
        />
      </SubSection>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

const ModelTitleHOC = withTranslation (null, {withRef: true})(ModelTitle);

export {ModelTitleHOC as ModelTitle};