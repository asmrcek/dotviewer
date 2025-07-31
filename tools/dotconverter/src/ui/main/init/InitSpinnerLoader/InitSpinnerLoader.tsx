import React, {Component} from "react";

import {SpinnerLoader} from "../../../components/SpinnerLoader/SpinnerLoader";

import "./InitSpinnerLoader.module.scss";

////////////////////////////////////////////////////////////////////////////////

type InitSpinnerLoaderProps =
  {
    // empty
  };

/**
 * Spinner loader with caption below displayed during the app initialization
 * process (i.e. before the store is initialized).
 */
export class InitSpinnerLoader extends Component<InitSpinnerLoaderProps, {}>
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
          innerColor="#72c9ff"
          backgroundColor="transparent"
          spinDuration="1s"
          height="25rem"
          width="25rem"
        />
        <div styleName="infoText">Initializing...</div>
      </div>
    );
  }
}
