import React, {Component} from "react";

import {SpinnerLoader} from "../../../components/SpinnerLoader/SpinnerLoader";

import "./ConversionSpinnerLoader.module.scss";

////////////////////////////////////////////////////////////////////////////////

type ConversionSpinnerLoaderProps =
  {
    // empty
  };

/**
 * Spinner loader with caption below displayed during the conversion process.
 */
export class ConversionSpinnerLoader extends Component<ConversionSpinnerLoaderProps, {}>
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
      <div styleName="loaderWrapper">
        <SpinnerLoader
          innerSize="1.45rem"
          innerColor="#21ff00"
          backgroundColor="transparent"
          spinDuration="1s"
          height="15rem"
          width="15rem"
        />
        <div styleName="infoText">Converting...</div>
      </div>
    );
  }
}
