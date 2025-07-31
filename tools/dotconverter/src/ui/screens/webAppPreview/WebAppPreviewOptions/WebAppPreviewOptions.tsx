import React, {ChangeEvent, Component} from "react";
import classNames from "classnames";

import {withTranslation, WithTranslation} from "react-i18next";
import {Section} from "../../../components/Section/Section";
import {InputFileWebAppPreview} from "./InputFileWebAppPreview/InputFileWebAppPreview";
import {changeInputFileWebAppPreview} from "./ducks/actions";
import {changeWebAppPreviewInputsValid} from "../ValidInputs/ducks/actions";
import {inputFileWebAppPreviewSelector} from "./ducks/selectors";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    inputFileWebAppPreview: ReturnType<typeof inputFileWebAppPreviewSelector>,

    changeInputFileWebAppPreview: typeof changeInputFileWebAppPreview,
    changeWebAppPreviewInputsValid: typeof changeWebAppPreviewInputsValid,
  };

type AdditionalProps = Partial<WithTranslation>;

/**
 * Represents section with input file options for web app preview.
 */
class WebAppPreviewOptions extends Component<Props, {}>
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
      <Section sectionTitle={t("common:headerCaptions.webAppPreviewInput")}>
        <InputFileWebAppPreview
          inputFileWebAppPreview={this.props.inputFileWebAppPreview}
          changeInputFileWebAppPreview={this.props.changeInputFileWebAppPreview}
          changeWebAppPreviewInputsValid={this.props.changeWebAppPreviewInputsValid}
        />
      </Section>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

type Props = AdditionalProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const WebAppPreviewOptionsHOC = withTranslation (null, {withRef: true})(WebAppPreviewOptions);

export {WebAppPreviewOptionsHOC as WebAppPreviewOptions};
