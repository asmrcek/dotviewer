import React, {Component, RefObject} from "react";

import Markdown from "react-markdown";

import helpMarkdown from "./md/help.md";
import "../../../../styles/partials/markdown.module.scss";
import {makeLinksElementOpenInOsBrowser} from "../../../other/utils/utils";

////////////////////////////////////////////////////////////////////////////////

type HelpScreenProps =
  {
    // possibly some other props not related to redux state
  };

/**
 * Represents the screen with help information for the application. Actually
 * renders a markdown help file where the info is written.
 */
export class HelpScreen extends Component<HelpScreenProps,{}>
{
  private _helpContentRef: RefObject<HTMLDivElement> = React.createRef();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);

    console.log("help screen ctor called");
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  componentDidMount()
  {
    // each time the help components mounts, we want to convert links in it
    // so that they open in the default OS browser and not in Electron
    if (this._helpContentRef.current)
    {
      makeLinksElementOpenInOsBrowser (this._helpContentRef.current);
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    return (
      <div styleName="markdown" ref={this._helpContentRef}>
        <Markdown source={helpMarkdown} />
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////
