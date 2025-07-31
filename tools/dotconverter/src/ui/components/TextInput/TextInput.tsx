import React, {ChangeEvent, Component, Props} from "react";
import update from "immutability-helper";
import classNames from "classnames";

import "./TextInput.module.scss";
import {InlineTooltipHelp} from "../TooltipHelp/InlineTooltipHelp/InlineTooltipHelp";

////////////////////////////////////////////////////////////////////////////////

export type TextInputProps =
  {
    /**
     * Current value of the input.
     */
    value: string,

    /**
     * Validation function, called every time the value of input changes.
     *
     * @param value   new value of the input
     */
    validateInput (value: string):
      {
        /**
         * TRUE if the new value of the input is valid.
         */
        isValid: boolean,

        /**
         * If the new value of the input isn't valid, contains an error message
         * with information about why the input isn't valid.
         */
        errorMessage?: string,

        /**
         * Callback which will be performed in the end inside the ._validateInput().
         */
        callback?: Function,
      },

    handleChange (newValue: string, isValid: boolean, changeComesFromUserInteraction: boolean),

    inputPurpose: TextInputPurpose,

    /**
     * Tooltip for the text input. Will be displayed at the right border.
     */
    tooltip?: React.ClassicElement<InlineTooltipHelp>,

    /**
     * Maximum number of characters that the user will be able to input.
     */
    maxCharLength?: number,
  };

type TextInputState =
  {
    isValid: boolean,
  };

////////////////////////////////////////////////////////////////////////////////

/**
 * Component that provides functionality of classical <input> HTML tag (text),
 * but tailored for React and with support for validation. If the validation
 * fails, an error message with explanation why it failed is displayed.
 */
export class TextInput extends Component<TextInputProps, TextInputState>
{
  static defaultProps =
    {
      value: "",
      maxCharLength: 512,
    };

  // FIXME won't be preserved when we wander to another screen and back due to react-router...
  state: TextInputState =
    {
      isValid: false,
    };

  /**
   * If the input contains an invalid value, this contains an explanation why
   * is that.
   */
  private _errorMessage?: string;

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
  // LIFECYCLE
  //////////////////////////////////////////////////////////////////////////////

  componentDidMount()
  {
    // Our TextInput component has validation capabilities and prints errors when
    // it receives invalid output, however, these capabilities are triggered from
    // its onChange handler, so in the initial render, no validation will happen.
    // That's a problem. We can solve this by calling this method right after
    // the component is mounted.
    this.validateOnCurrentValue();
  }

  componentDidUpdate (prevProps: TextInputProps)
  {
    // Important when the value was updated outside of the component, e.g. not
    // by user input, but some redux action.
    // (But only validate if the value has changed.)
    if (prevProps.value !== this.props.value)
    {
      this.validateOnCurrentValue();
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Sets a new value for the input, and validates it.
   *
   * Note:
   * The value is set regardless of whether the value is valid or not! We allow
   * input to have invalid value (however, in that case, the user is informed
   * that the value is invalid).
   *
   * @param value   new value to be set
   */
  setValue (value: string, changeComesFromUserInteraction?: boolean)
  {
    // (it's better to validate first since then we're able to retrieve info
    // about valid status)
    const isValid = this._validateInput (value);

    this.props.handleChange (value, isValid, changeComesFromUserInteraction);
  }

  /**
   * Necessary for proper initial validation of the component.
   *
   * @see componentDidMount
   */
  validateOnCurrentValue()
  {
    this.setValue (this.props.value);
  }

  /**
   * Executed every time value of the input changes (from the UI, i.e. by user
   * action).
   */
  private _handleChange = (event: ChangeEvent<HTMLInputElement>) =>
  {
    const target = event.target;
    const value = target.value;

    this.setValue (value, true);
  };

  /**
   * Validates the given value. Be aware that the actual validation is carried
   * out by function received in props, not by this method. However, it's
   * important we do it like this, because if the value isn't valid, we receive
   * an error message (saying why the value isn't valid) and we can display it
   * near the component in UI.
   *
   * @param value   value that should be validated
   */
  private _validateInput (value: string)
  {
    const validationResult = this.props.validateInput (value);

    if (!validationResult.isValid)
    {
      this._errorMessage = validationResult.errorMessage;
    }

    this.setState (prevState =>
    {
      return update (prevState,
        {
          isValid:
            {
              $set: validationResult.isValid,
            }
        });
    });

    if (validationResult.callback)
    {
      validationResult.callback();
    }

    return validationResult.isValid;
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    // it's necessary to append custom data attribute to <input> element if it
    // has tooltip help so we can do some CSS adjustments (see ToolTipHelp.module.scss)
    const hasTooltipHelp = this.props.tooltip ? true : undefined;

    return (
      <>


        <div styleName={classNames("TextInput", inputPurposeToCssClasses[this.props.inputPurpose])}>
          {
            (!this.state.isValid && this._errorMessage &&
              <div styleName="errorMessage">{this._errorMessage}</div>
            )
          }
          <input type="text"
                 value={this.props.value}
                 onChange={this._handleChange}
                 maxLength={this.props.maxCharLength}
                 data-has-tooltip-help={hasTooltipHelp}
          />
          {this.props.tooltip}
        </div>
      </>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

/**
 * In our app, we use text inputs for several purposes.
 */
export enum TextInputPurpose
{
  NAME,
  FILE_OR_DIRECTORY,
  COLUMN_FORMAT,
  NUMBER,
}

/**
 * Mapping from text input's purpose to the corresponding CSS class.
 *
 * @see TextInputPurpose
 */
const inputPurposeToCssClasses =
  {
    [TextInputPurpose.NAME]: "namePurposeStyle",
    [TextInputPurpose.FILE_OR_DIRECTORY]: "fileOrDirectoryPurposeStyle",
    [TextInputPurpose.COLUMN_FORMAT]: "columnFormatPurposeStyle",
    [TextInputPurpose.NUMBER]: "numberPurposeStyle",
  };
