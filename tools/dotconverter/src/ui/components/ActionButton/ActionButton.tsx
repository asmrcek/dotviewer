import React, {Component} from "react";

import classNames from "classnames";

import styles from "./ActionButton.module.scss";

////////////////////////////////////////////////////////////////////////////////

type ActionButtonProps =
  {
    /**
     * Useful for handleClick() callbacks. In parent component that renders
     * this component, we attach data-key property to this component (as prop).
     * The handleClick() then can read the data-key property from
     * event.currentTarget.dataset.key and identify to which object does the
     * image button "belongs", which is good because using this, we
     * don't have to create (in parent component) many inline handleClick callbacks
     * into which we pass data-key.
     */
    "data-key"?: string,

    imageUrl: string,

    //imageWidth?: string,

    customButtonCssClass?: string,
    additionalButtonCssClass?: string,

    handleClick: (event: React.MouseEvent<HTMLElement, MouseEvent>) => void,
  };

/**
 * Button that is used for displaying "action" button - that is, a button with
 * an image that indicates an action like "Run", "Open" etc.
 */
export class ActionButton extends Component<ActionButtonProps, {}>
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
    const buttonClass = this.props.customButtonCssClass || styles.ActionButton;

    return (
      <button className={classNames (buttonClass, this.props.additionalButtonCssClass)}
              onClick={this.props.handleClick}
              data-key={this.props["data-key"]}>
        <img src={this.props.imageUrl} />
      </button>
    );
  }
}
