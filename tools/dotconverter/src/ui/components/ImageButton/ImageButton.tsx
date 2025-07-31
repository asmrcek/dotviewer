import React, {Component, CSSProperties} from "react";

import classNames from "classnames";

import styles from "./ImageButton.module.scss";

////////////////////////////////////////////////////////////////////////////////

type ImageButtonProps =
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

    imageWidth?: string,

    customButtonCssClass?: string,

    handleClick: (event: React.MouseEvent<HTMLElement, MouseEvent>) => void,
  };

/**
 * Button that is used for displaying button with an image before the button's
 * children content (the children content is title of the button).
 */
export class ImageButton extends Component<ImageButtonProps, {}>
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
    const imageStyle: CSSProperties =
      {
        width: this.props.imageWidth,
      };

    const buttonClass = this.props.customButtonCssClass || styles.ImageButton;

    return (
      <button className={classNames (buttonClass)} onClick={this.props.handleClick} data-key={this.props["data-key"]}>
        <img src={this.props.imageUrl} style={imageStyle} />
        {this.props.children}</button>
    );  }
}
