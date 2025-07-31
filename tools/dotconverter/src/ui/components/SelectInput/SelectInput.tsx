import React, {Component} from "react";

import "./SelectInput.module.scss";

////////////////////////////////////////////////////////////////////////////////

type SelectInputProps =
  {
    /**
     * Key which appears in .options which will be default value for the select.
     */
    value: string,

    options: SelectOptions,

    /**
     * Callback executed when <select> is changed.
     */
    onChange (event: React.ChangeEvent<HTMLSelectElement>),
  };

/**
 * Definition of select <option>s. Keys are what will be assigned to option's
 * value, values are what will be displayed as title in UI.
 *
 * Example:
 *
 * {
 *   car: "My great car",
 *   ship: "Big ship",
 * }
 *
 * When an <option> is selected, SelectInputProps.onChange callback is invoked
 * with event as argument. To find out which <option> was selected, access
 * event.target.value; you will probably need to cast it to appropriate type,
 * since it would always be string.
 * So, if in our example above an <option> with car is selected, event.target.value
 * would return "car".
 */
type SelectOptions =
  {
    [selectValue: string]: string,
  };

/**
 * Component that provides functionality of classical <select> HTML tag, but
 * tailored for React.
 */
export class SelectInput extends Component<SelectInputProps, {}>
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
      <div styleName="SelectInput">
        <select value={this.props.value} onChange={this.props.onChange}>
          {Object.keys(this.props.options).map ((selectValue: string) =>
          {
            const selectValueDisplayTitle: string = this.props.options[selectValue];

            return <option value={selectValue} key={selectValue}>{selectValueDisplayTitle}</option>;
          })}
        </select>
      </div>
    );
  }
}
