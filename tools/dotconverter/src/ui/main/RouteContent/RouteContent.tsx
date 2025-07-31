import React, {Component} from "react";

import "./RouteContent.module.scss";

import {initialRoute, routes} from "../routes/routes";

import {Route} from "react-router-dom";
import {ViewerPreviewScreen} from "../../screens/webAppPreview/WebAppPreviewScreen";
import {ConversionScreen} from "../../screens/conversion/ConversionScreen";
import {UploadScreen} from "../../screens/upload/UploadScreen";
import {HelpScreen} from "../../screens/help/HelpScreen";
import {SettingsScreen} from "../../screens/settings/SettingsScreen";

////////////////////////////////////////////////////////////////////////////////

type RouteContentProps =
  {
    // actually a menu height in px - we need the content to be positioned
    // below the menu so the menu won't ever occlude it
    offsetFromTopPx: number,

    // TODO maybe we don't need .menuVisible anymore? viewerPreviewVisible suffices...
    menuVisible: boolean,
    setMenuVisible: Function,

    viewerPreviewVisible: boolean,
    setViewerPreviewVisible: Function,
  };

/**
 * Component that displays content, i.e. current screen of the Dotconverter.
 * The content is displayed via routes.
 */
export class RouteContent extends Component<RouteContentProps,{}>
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
    //const SettingsComp = routes.settings.component;

    //const InitialRouteComponent = ConversionScreen;

    const ROUTE_CONTENT_PADDING_TOP_PX = 10;

    return (
      <div styleName="RouteContent" style={{
        // Note: it's better to use padding-top instead of absolute top position
        // because with position, we get scrollbars on screens that don't need
        // them.
        //position: "absolute",
        //top: this.props.offsetFromTopPx,
        "paddingTop": (this.props.offsetFromTopPx + ROUTE_CONTENT_PADDING_TOP_PX),
      }}>
        <Route exact path={initialRoute.path} component={initialRoute.component} />
        <Route path={routes.conversion.path} component={ConversionScreen} />
        <Route path={routes.settings.path} component={SettingsScreen} />

        <Route path={routes.webAppPreview.path} render={(routeProps) => (
          <ViewerPreviewScreen {...routeProps}
                               setMenuVisible={this.props.setMenuVisible}

                               viewerPreviewVisible={this.props.viewerPreviewVisible}
                               setViewerPreviewVisible={this.props.setViewerPreviewVisible}
          />
        )}
        />

        <Route path={routes.upload.path} component={UploadScreen} />
        <Route path={routes.help.path} component={HelpScreen} />
      </div>
    );
  }
}
