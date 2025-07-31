import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {SettingOption} from "./SettingOption";

////////////////////////////////////////////////////////////////////////////////

/**
 * Groups <SettingOption> components together, think of it like a "section"
 * of settings.
 *
 * Example:
 *
 * <SettingOptions columnCaption={["Attribute Name", "Is visible"}}>
 *   <SettingOption>
 *     <div>Intensity</div>
 *     <div>{this.props.isPositionVisible or something like that}</div>
 *   </SettingOption>
 *   <SettingOption>
 *     <div>Color</div>
 *     <div>{this.props.isIntensityVisible or something like that}</div>
 *   </SettingOption>
 * </SettingOptions>
 *
 * This markup produces something like this:
 *
 * (Normal resolution):
 *
 * -----------------------------------
 * | ATTRIBUTE NAME   |  IS VISIBLE  |
 * -----------------------------------
 * | Intensity        |    true      |
 * | Color            |    false     |
 * -----------------------------------
 *
 * (Small resolution):
 *
 * -----------------------------------
 * | ATTRIBUTE NAME                  |
 * | Intensity                       |
 * |                                 |
 * | IS VISIBLE                      |
 * | true                            |
 * |                                 |
 * |                                 |
 * | ATTRIBUTE NAME                  |
 * | Color                           |
 * |                                 |
 * | IS VISIBLE                      |
 * | false                           |
 * -----------------------------------
 */
class SettingsOptions extends Component
{
  static propTypes =
    {
      columnCaptions: PropTypes.arrayOf(PropTypes.string),

      children: PropTypes.oneOfType([
        // it should be either single or array of SettingOption component,
        // but I cannot get prop definition to work for it
        PropTypes.element,
        PropTypes.arrayOf(PropTypes.element),
      ]),
    };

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
    // create a header with given column captions,
    // we'll use <SettingOption> for that
    const settingsHeader = this.props.columnCaptions ?
                           <SettingOption isHeader={true}>
                             {
                               this.props.columnCaptions.map (caption =>
                               {
                                 return <div key={caption}>{caption}</div>;
                               })
                             }
                           </SettingOption>
      : null;

    // we want to pass column captions prop down to <SettingOption> children
    // (it's necessary that children also know about column caption
    // for correct display in smaller resolutions)
    const settingOptionChildrenWithColumnCaptionsPassed = React.Children.map (
      this.props.children, (child) =>
      {
        // Markup may contain as children also falsy values such as false or null,
        // this happens when we conditionally render in JSX using constructs
        // like {flagIsSet && <div>Something</div>}, which will produce false
        // when the flagIsSet is false, and that false will be included in markup
        // as a child. We have to throw these out, since they're "invalid" and
        // would cause us problems now when we want to clone and pass props to
        // children.
        if (!child)
        {
          return;
        }

        return React.cloneElement (child, {columnCaptions: this.props.columnCaptions});
      });

    return (
        <div className="setting-options">
          {settingsHeader}
          {settingOptionChildrenWithColumnCaptionsPassed}
        </div>
    );
  }

}

////////////////////////////////////////////////////////////////////////////////

export {SettingsOptions};
