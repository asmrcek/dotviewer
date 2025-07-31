import React, {Component} from "react";
import ReactDOM from "react-dom";
import "../translation/i18n";
import {initDotconverterUiElement, DotconverterUi} from "./main/DotconverterUi";

////////////////////////////////////////////////////////////////////////////////

// Initialize the UI
ReactDOM.render (
  <DotconverterUi />,
  initDotconverterUiElement(),
);
