import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import {withExplanation} from "../../../../../hoc/withExplanation";

////////////////////////////////////////////////////////////////////////////////

class SettingOption extends Component
{
  static propTypes =
    {
      visible: PropTypes.bool,

      subOptionsOpened: PropTypes.bool,

      columnCaptions (props, propName, componentName)
      {
        const value = props[propName];

        // nothing passed, but captions are not required, so ok..
        if (typeof value === "undefined")
        {
          return;
        }

        // (captions passed)

        // verify it's an array
        if (!Array.isArray(value))
        {
          return new Error (`'${propName}' in '${componentName}' must be an array.`);
        }


        // verify it's an array of strings
        value.forEach ((arrayElem, index) =>
        {
          if (arrayElem.constructor !== String)
          {
            console.error(`Non-string element found at index ${index}: `, arrayElem, " | full array: ", value);

            return new Error (`'${propName}' in '${componentName}' must be an array of strings, but non-string element was found.`);
          }
        });

        // verify we have a caption for each child
        if (typeof props.children !== "undefined")
        {
          if (value.length !== props.children.length)
          {
            console.warn (`'${propName}' in '${componentName}' doesn't have same number of captions (${value.length}) and children (${props.children.length}). This isn't necessarily a mistake, but may be, so watch out.`);
          }
        }
      },

      isHeader: PropTypes.bool,

      children: PropTypes.node.isRequired,

      // TODO later change to SettingOptions type
      subOptions: PropTypes.node,

      style: PropTypes.object,

      //cssClass: PropTypes.string,
    };

  static defaultProps =
    {
      //cssClass: "",

      visible: true,
      subOptionsOpened: false,
      isHeader: false,
      style: {},
    };

  constructor (props)
  {
    super (props);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  render()
  {
    if (!this.props.visible)
    {
      return null;
    }

    return (
      <React.Fragment>
      <div className={
        classNames(
          "setting-option",
          {
            "setting-option-header": this.props.isHeader,
          }
        )
      }
      style={this.props.style}
      >
        {
          React.Children.map (this.props.children, (child, index) =>
          {
            const columnCaption = this.props.columnCaptions ? this.props.columnCaptions[index] : "";

            return (
              <div className="setting-option__item" data-column-name={columnCaption} key={columnCaption || index}>
                <div className="setting-option__item-content">
                  {child}
                </div>
              </div>
            )
          })
        }
      </div>
        {this.props.subOptionsOpened &&
        this.props.subOptions}
      </React.Fragment>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

const SettingOptionWithExplanation = withExplanation (SettingOption);

export {
  SettingOptionWithExplanation as SettingOption,
};
