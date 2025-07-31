import React, {Component} from "react";
import ReactDOM from "react-dom";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";
import {PointInfo} from "./PointInfo";
import {Vector3} from "three";
import {ViewerInterfaceForUi} from "../../other/CommunicationInterfaces/ViewerInterfaceForUi";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class that manages point info onscreen windows. Currently it manages only
 * point inspection window.
 */
class PointInfoManager extends Component
{
  static propTypes =
    {
      viewerInterfaceForUi: PropTypes.instanceOf (ViewerInterfaceForUi).isRequired,

      isMouseOverUi: PropTypes.bool.isRequired,
      isMouseOverDocument: PropTypes.bool.isRequired,
    };

  constructor (props)
  {
    super (props);

    // (we will add sometime later, for now, we only have point info for
    // point inspection)
    //this._pointInfos = [];

    /////////////////////////////////////////
    // STATE
    /////////////////////////////////////////

    this.state =
      {
        pointInspection:
          {
            allowedVisible: false,

            pointInformation: null,

            infoElementTargetPosition:
              {
                x: -1,
                y: -1,
              },

            remainInPreviousConfiguration: false,
          },
      };
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSORS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * @returns {boolean}
   */
  isPointInspectionActive()
  {
    return this.state.pointInspection.allowedVisible;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ACTIONS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * See ._setPointInspectionActiveState()
   */
  activatePointInspection()
  {
    this._setPointInspectionActiveState(true);
  }

  /**
   * See ._setPointInspectionActiveState()
   */
  deactivatePointInspection()
  {
    this._setPointInspectionActiveState(false);
  }

  /**
   * Turns on/off point inspection, i.e. the behavior where a point is picked
   * each frame and its info is displayed on-screen on each mouse move event.
   *
   * @param   {boolean} active   TRUE to turn point inspection on
   * @private
   */
  _setPointInspectionActiveState (active)
  {
    this.setState (update (this.state,
      {
        pointInspection:
          {
            allowedVisible:
              {
                $set: active,
              }
          }
      }));

    this.props.viewerInterfaceForUi.setPickPointEveryFrame (active);
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Updates information in definition for point inspection mode.
   *
   * @param {PointInformation}  pointInformation      object with new point information (point currently under the mouse)
   * @param {number}            pointScreenPositionX  screen position of the point that is currently under the mouse
   * @param {number}            pointScreenPositionY  screen position of the point that is currently under the mouse
   */
  updatePointInspectionInformation = (pointInformation, pointScreenPositionX, pointScreenPositionY) =>
  {
    this.setState (prevState => update(prevState,
      {
        pointInspection:
          {
            pointInformation:
              {
                $set: pointInformation,
              },

            infoElementTargetPosition:
              {
                x:
                  {
                    $set: pointScreenPositionX,
                  },

                y:
                  {
                    $set: pointScreenPositionY,
                  },
              },
          },
      }));
  };

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE METHODS
  //////////////////////////////////////////////////////////////////////////////

  static getDerivedStateFromProps (nextProps, prevState)
  {
    return update (prevState,
      {
        pointInspection:
          {
            isMouseOverUi:
              {
                $set: nextProps.isMouseOverUi,
              },

            isMouseOverDocument:
              {
                $set: nextProps.isMouseOverDocument,
              },
          },
      });
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const pointInspectionInfo =
      <PointInfo
        viewerInterfaceForUi={this.props.viewerInterfaceForUi}

        allowedVisible={this.state.pointInspection.allowedVisible}

        isMouseOverUi={this.state.pointInspection.isMouseOverUi}
        isMouseOverDocument={this.state.pointInspection.isMouseOverDocument}

        elementTargetPosition={this.state.pointInspection.infoElementTargetPosition}
        pointInformation={this.state.pointInspection.pointInformation}

        updatePointInfo={this.updatePointInspectionInformation}
        remainInPreviousConfiguration={this.state.pointInspection.remainInPreviousConfiguration}
      />;

    return (
        <React.Fragment>
          {pointInspectionInfo}
        </React.Fragment>
      );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PointInfoManager};
