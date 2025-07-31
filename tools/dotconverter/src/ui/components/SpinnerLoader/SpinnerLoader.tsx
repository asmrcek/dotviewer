import React, {Component, CSSProperties} from "react";

import "./SpinnerLoader.scss";

////////////////////////////////////////////////////////////////////////////////

/**
 * Note: due to the way how the spinner is achieved via CSS (through borders),
 * the length of the spinning part can be either 0%, 25%, 50%, 75% or 100%;
 * e.g. if left border is on and others are hidden, it will be 25% long, if
 * left and top are on and others hidden, it will be 50% long etc.
 *
 * @param innerSize        how much of the circular spinner will actually be visible
 * @param innerColor       color of the spinning part of the spinner
 * @param backgroundColor  color of the non-spinning part
 * @param spinDuration     how fast the spinner will spin
 * @param width            width of the spinner
 * @param height           height of the spinner
 * @param doubleSpinner    type of the spinner; false yields classic spinner, true yields spinner with two spinning parts facing each other
 */
type SpinnerLoaderProps =
  {
    innerSize: string,
    innerColor: string,
    backgroundColor: string,
    spinDuration: string,
    width: string,
    height: string,
    doubleSpinner: boolean,
  };

/**
 * Circular spinner.
 */
export class SpinnerLoader extends Component<SpinnerLoaderProps, {}>
{
  static defaultProps: Partial<SpinnerLoaderProps> =
    {
      innerSize: "0.6rem",
      innerColor: "blue",
      backgroundColor: "transparent",
      spinDuration: "1.6s",
      width: "3rem",
      height: "3rem",
      doubleSpinner: true,
    };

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
    const spinnerStyle: CSSProperties =
      {
        width: this.props.width,
        height: this.props.height,

        border: `${this.props.innerSize} solid ${this.props.backgroundColor}`,

        borderRadius: "50%",

        borderTop: `${this.props.innerSize} solid ${this.props.innerColor}`,

        borderBottom: this.props.doubleSpinner ? `${this.props.innerSize} solid ${this.props.innerColor}` : null,

        // Note:
        // We assume that we have global css rule "@keyframes spinFullCircle {...}" available.
        // In this component, we achieved that through SpinnerLoader.scss
        animation: `spinFullCircle ${this.props.spinDuration} linear infinite`,
      };

    return (
      <div style={spinnerStyle} />
    );
  }
}
