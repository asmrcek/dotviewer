import React, {Component, ReactNode} from "react";
import ReactDOM from "react-dom";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";
import {Vector3} from "three";
import {ViewerInterfaceForUi} from "../../other/CommunicationInterfaces/ViewerInterfaceForUi";

////////////////////////////////////////////////////////////////////////////////

/**
 * Notification-like window with an information about a point's attributes
 * (position, intensity, ...). Displayed near the specified position at the
 * given "alignment", i.e. on bottom-right of the specified position. Ensures
 * that the window doesn't get ouf of the screen and if it does, the alignment
 * is automatically adjusted so it won't.
 */
class PointInfo extends Component
{
  static propTypes =
    {
      allowedVisible: PropTypes.bool.isRequired,

      isMouseOverUi: PropTypes.bool.isRequired,
      isMouseOverDocument: PropTypes.bool.isRequired,

      viewerInterfaceForUi: PropTypes.instanceOf (ViewerInterfaceForUi).isRequired,

      // is of PointInformation typedef, see the JSDoc somewhere
      pointInformation: PropTypes.object,

      // When this is set to true, then info will display the point information
      // that is stored in its definition, and will not accept new point information.
      // Moreover, the info element will stay at the same position (!!!)
      // Usually set to false.
      // TODO Make the element change its position when viewer view changes.
      //      This will require to compute new screen coordinates each time a view changes (we can compute them from available .pointInformation in definition)
      remainInPreviousConfiguration: PropTypes.bool,

      // the "base" position from which we will resolve the actual element
      // position, usually something like screen position of the clicked point
      elementTargetPosition: PropTypes.shape(
        {
          x: PropTypes.number,
          y: PropTypes.number,
        }
      ),

      // how far will be element placed from the target position (think
      // something like margin/padding)
      elementOffset: PropTypes.shape(
        {
          x: PropTypes.number,
          y: PropTypes.number,
        }
      ),

      // where the element will be placed with respect to the target position,
      // i.e. on top right of the element, on bottom left of the element etc.
      elementAlign: PropTypes.oneOf(["topLeft", "topRight", "bottomLeft", "bottomRight"]),

      // [DEV]? for updating target position
      updatePointInfo: PropTypes.func,
    };

  static defaultProps =
    {
      pointInformation: null,

      remainInPreviousConfiguration: false,

      elementTargetPosition:
        {
          x: 300,
          y: 300,
        },

      elementOffset:
        {
          x: 20,
          y: 20,
        },

      elementAlign: "bottomRight",
    };

  constructor (props)
  {
    super (props);

    //////////////////////////////////////////////////
    // REFS
    //////////////////////////////////////////////////

    this._pointInfoElementRef = React.createRef();

    //////////////////////////////////////////////////
    // STATE
    //////////////////////////////////////////////////

    this.state =
      {
        // the initial element position doesn't matter, since it will be
        // overwritten with "correct" values after the first render anyway
        elementPosition:
          {
            x: 0,
            y: 0,
          },

        // this actually doesn't need to be set here since it will be set
        // to true by the .getDerivedStateFromProps()
        runElementInViewportCheck: true,

        // will be set by .getDerivedStateFromProps()
        pointInformation: null,

        isMouseOverElement: false,
      };

    //////////////////////////////////////////////////
    // MISC
    //////////////////////////////////////////////////

    /**
     * Flag that indicates whether the component actually renders stuff or not.
     *
     * Resolved in each .render(). We store it as instance variable, no need
     * to store it in definition, because... well, because it's resolved in each
     * render.
     *
     * @type {boolean}
     * @private
     */
    this._actuallyVisible = false;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ELEMENT POSITION COMPUTATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Computes element position for the given target position and align.
   *
   * @param   {string}                  alignType               "topLeft", "topRight", "bottomLeft" or "bottomRight"; see props.alignType
   * @param   {{x: number, y: number}}  elementTargetPosition   usually a screen coordinate of a point or something like that, think of this as a base position from which the element position will be computed
   * @param   {{x: number, y: number}}  elementOffset           offset from the target position (we usually don't want to place element right at the target position)
   * @param   {number}                  elementWidth            width of the rendered element
   * @param   {number}                  elementHeight           height of the rendered element
   * @returns {{x: number, y: number}}                          element position
   * @private
   */
  static _computeElementPositionForAlign (alignType, elementTargetPosition, elementOffset, elementWidth, elementHeight)
  {
    // compute correct positioning depending on the specified alignment
    switch (alignType)
    {
      case "topLeft":
      {
        return {
          x: elementTargetPosition.x - (elementOffset.x + elementWidth),
          y: elementTargetPosition.y - (elementOffset.y + elementHeight),
        }
      }
        break;

      case "topRight":
      {
        return {
          x: elementTargetPosition.x + elementOffset.x,
          y: elementTargetPosition.y - (elementOffset.y + elementHeight),
        }
      }
        break;

      case "bottomLeft":
      {
        return {
          x: elementTargetPosition.x - (elementOffset.x + elementWidth),
          y: elementTargetPosition.y + elementOffset.y,
        }
      }
        break;

      case "bottomRight":
      {
        return {
          x: elementTargetPosition.x + elementOffset.x,
          y: elementTargetPosition.y + elementOffset.y,
        }
      }
        break;

      default:
      {
        throw new Error("Unknown alignment.");
      }
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // ELEMENT REPOSITIONING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Data structure representing bounding box of the rendered element.
   *
   * Little visualization:
   *
   * e = element content
   *
   * -----------------------
   * |        top          |
   * |      eeeeeeee       |
   * | left eeeeeeee right |
   * |      eeeeeeee       |
   * |       bottom        |
   * |                     |
   * -----------------------
   *
   * Although it resembles the structure which can be obtained by calling the
   * standard method .getBoundingClientRect(), it's not the same. We construct
   * this object ourselves.
   *
   * @typedef   {Object}  ElementBoundingRect
   * @property  {number}  top
   * @property  {number}  bottom
   * @property  {number}  left
   * @property  {number}  right
   * @property  {number}  width
   * @property  {number}  height
   */

  /**
   * String value that represents (horizontal or vertical) part of the
   * element's alignment. Could be "Left", "Right", "top" or "bottom".
   *
   * @typedef {string} AlignPart
   */

  /**
   * Returns alignment opposite to the given, e.g. if "top" is given, then
   * "bottom" is returned.
   *
   * @param   {AlignPart} alignPart
   * @returns {AlignPart}             opposite align part to the one given in the argument
   * @private
   */
  _getOppositeAlignPart (alignPart)
  {
    if (alignPart === "top")
    {
      return "bottom";
    }

    if (alignPart === "bottom")
    {
      return "top";
    }

    if (alignPart === "Left")
    {
      return "Right";
    }

    if (alignPart === "Right")
    {
      return "Left";
    }

    throw new Error ("Unknown alignment");
  }

  /**
   * Ensures that the alignment chosen for the element doesn't make it go partly
   * (or entirely) off the viewport (screen). This method is always called twice,
   * since alignment comprises of horizontal and vertical part.
   *
   * For example, suppose the alignment is "bottomRight" and the element crosses
   * the bottom screen edge, i.e. something like this:
   *
   * |------------------|
   * |                  |
   * |                  |
   * |                  |
   * |            T     |
   * |             eee  |
   * |-------------eee--|
   *               eee
   *
   * T denotes target position, e denotes element. You can see that the element
   * is partly out of the screen in vertical direction. It's ok in horizontal
   * direction. The method will be called twice like this:
   *
   * ("bottom", true)
   * -> will return "top", because the element was out of the screen, so it
   *   returned the opposite (vertical) alignment
   * ("Right", false)
   * -> will return "Right", because the element was NOT out of the screen in
   *   the (horizontal) direction
   *
   * Some other method that is calling this method will then compose the results
   * of two calls of this method and the final alignment for the element will
   * be, not suprisingly, "topRight", and it will look like this:
   *
   * |------------------|
   * |             eee  |
   * |             eee  |
   * |             eee  |
   * |            T     |
   * |                  |
   * |------------------|
   *
   * @param   {AlignPart} alignPart                                       horizontal or vertical alignment
   * @param   {boolean}   elementCrossesViewportBoundaryInGivenAlignPart  TRUE if the alignment causes the rendered element to be displayed (partly or entirely) off the viewport (screen)
   * @returns {AlignPart}                                                 horizontal or vertical alignment (depending on the given alignPart) that does not make the element go out of the screen
   * @private
   */
  _correctAlignPartToBeWithinViewport (alignPart, elementCrossesViewportBoundaryInGivenAlignPart)
  {
    if (elementCrossesViewportBoundaryInGivenAlignPart)
    {
      return this._getOppositeAlignPart (alignPart);
    }
    else
    {
      return alignPart;
    }
  }

  /**
   * Holds info about sides where the element is going off the screen boundaries
   * (edges). For example, if left is TRUE and the rest is FALSE, the situation
   * looks like this:
   *
   *     -----------------------
   *     |                     |
   *     |                     |
   *   ee|eee                  |
   *   ee|eee                  |
   *   ee|eee                  |
   *     |                     |
   *     -----------------------
   *
   * @typedef   {Object}  BoundaryCrossesInfo
   * @property  {boolean} top
   * @property  {boolean} bottom
   * @property  {boolean} left
   * @property  {boolean} right
   */

  /**
   * Finds where the element crosses the viewport boundaries, in other words,
   * where it goes partly (or entirely) off the screen.
   *
   * @param   {ElementBoundingRect} elementBoundingRect   bounding box of the rendered element
   * @param   {number}              viewportWidth         width of the screen
   * @param   {number}              viewportHeight        height of the screen
   * @returns {BoundaryCrossesInfo}
   * @private
   */
  _findViewportBoundaryCrosses (elementBoundingRect, viewportWidth, viewportHeight)
  {
    const boundaryCrosses =
      {
        top: false,
        bottom: false,
        left: false,
        right: false,
      };

    if (elementBoundingRect.top < 0)
    {
      // vertical overflow at top screen edge
      boundaryCrosses.top = true;
    }

    if (elementBoundingRect.bottom > viewportHeight)
    {
      // vertical overflow at bottom screen edge
      boundaryCrosses.bottom = true;
    }

    if (elementBoundingRect.left < 0)
    {
      // horizontal overflow at left screen edge
      boundaryCrosses.left = true;
    }

    if (elementBoundingRect.right > viewportWidth)
    {
      // horizontal overflow at right screen edge
      boundaryCrosses.right = true;
    }

    return boundaryCrosses;
  }

  /**
   * The main function that computes the element position (for the alignment
   * given in props) and makes sure that it won't go off-screen, and if it does,
   * it will adjust the position (by changing alignment) so it fits onto the
   * screen.
   *
   * @private
   */
  _ensureElementToBeInsideViewport ()
  {
    // since this method is called also on .componentDidUpdate(), it may happen
    // that the component actually became hidden in which case, the element
    // is hidden and ref currently doesn't exist
    //if (!this._pointInfoElementRef.current)
    if (!this._actuallyVisible)
    {
      this.setState (update (this.state,
        {
          runElementInViewportCheck:
            {
              $set: false,
            },
        }));

      return;
    }

    // the element has been already rendered at this time, so we're able to
    // grab its its width and height
    const {width: elementWidth, height: elementHeight} = this._pointInfoElementRef.current.getBoundingClientRect();

    ///////////////////////////////////////
    // COMPUTING INITIAL ELEMENT POSITION
    ///////////////////////////////////////

    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;

    // Now we compute "candidate" element position, which will be used if the
    // element won't go off the screen.

    const elementPositionCandidate = PointInfo._computeElementPositionForAlign (
      this.props.elementAlign,
      this.props.elementTargetPosition,
      this.props.elementOffset,
      elementWidth,
      elementHeight,
    );

    /**
     * @type {ElementBoundingRect}
     */
    const elementBoundingClientRect =
      {
        left: elementPositionCandidate.x,
        right: elementPositionCandidate.x + elementWidth,
        top: elementPositionCandidate.y,
        bottom: elementPositionCandidate.y + elementHeight,

        width: elementWidth,
        height: elementHeight,
      };

    ///////////////////////////////////////
    // POSSIBLY REPOSITIONING THE ELEMENT
    ///////////////////////////////////////

    // Now we will check if the element goes out of the screen if it is
    // positioned at the candidate position.

    // find where point info element "overflows" the screen, i.e. goes outside
    const boundaryCrosses = this._findViewportBoundaryCrosses (elementBoundingClientRect, windowWidth, windowHeight);

    // ensure such alignment for the element that it won't go out of the screen
    // (the new alignment will be the same as the original one if the element
    // doesn't go out from the screen in both vertical and horizontal direction,
    // and it will be different when it does)
    let elementAlignVerified;
    switch (this.props.elementAlign)
    {
      case "bottomRight":
      {
        elementAlignVerified = this._correctAlignPartToBeWithinViewport("bottom", boundaryCrosses.bottom) + this._correctAlignPartToBeWithinViewport("Right", boundaryCrosses.right);
      }
        break;

      case "bottomLeft":
      {
        elementAlignVerified = this._correctAlignPartToBeWithinViewport("bottom", boundaryCrosses.bottom) + this._correctAlignPartToBeWithinViewport("Left", boundaryCrosses.left);
      }
        break;

      case "topRight":
      {
        elementAlignVerified = this._correctAlignPartToBeWithinViewport("top", boundaryCrosses.top) + this._correctAlignPartToBeWithinViewport("Right", boundaryCrosses.right);
      }
        break;

      case "topLeft":
      {
        elementAlignVerified = this._correctAlignPartToBeWithinViewport("top", boundaryCrosses.top) + this._correctAlignPartToBeWithinViewport("Left", boundaryCrosses.left);
      }
        break;

      default:
      {
        throw new Error("Unknown element align.");
      }
    }

    ///////////////////////////////////////
    // CHOOSING FINAL ELEMENT POSITION
    ///////////////////////////////////////

    // If the verified align is the same as the original one, it's ok and we
    // use the initially computed element position. Otherwise, the original
    // alignment causes element to go off-screen, so we need to compute a new
    // position with a verified align (which doesn't make element go off-screen).
    // Please note that we assume that element is smaller than screen, i.e.
    // it holds that element width < screen width and element height > screen height
    // (the equation is not precise since we need to inlude element offsets
    // as well, but you get the idea).
    // Update: The equation is actually that element width < screen width / 2,
    // same / 2 for height. That's because it can happen that the current
    // alignment will overflow from screen, so it will be flipped to the opposite
    // side, but it may be the case that there's not enough space on the opposite
    // side as well. But if these equations holds, it's guaranteed that there
    // will always be enough space.

    let elementPositionFinal;
    if (this.props.elementAlign === elementAlignVerified)
    {
      elementPositionFinal = elementPositionCandidate;
    }
    else
    {
      elementPositionFinal = PointInfo._computeElementPositionForAlign (
        elementAlignVerified,
        this.props.elementTargetPosition,
        this.props.elementOffset,
        elementWidth,
        elementHeight,
      );
    }

    ///////////////////////////////////////
    // STATE UPDATE
    ///////////////////////////////////////

    this.setState (update (this.state,
      {
        elementPosition:
          {
            x:
              {
                $set: elementPositionFinal.x,
              },

            y:
              {
                $set: elementPositionFinal.y,
              },
          },

        runElementInViewportCheck:
          {
            $set: false,
          },
      }));
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  // TODO revise docs
  /**
   * Updates point inspection point info with the most current picked point
   * from under the mouse.
   *
   * Note: When the user moves the view, point info for new point won't be
   * displayed immediately, because we have to wait for a new picking map
   * to be recorded. That is something like 200-500ms from the time when
   * the view has stopped changing, see Picking.js, Picking.Settings.PICKING_UPDATE_INTERVAL
   * for more info. When a new picking map is available, then
   * .isViewChanging() returns true, and we can display
   * up-to-date point info.
   *
   * Also, there's a little problem with "flashing" - sometimes the new point
   * info displayed after the view ends flashes. It's a little annoying, but
   * not a fatal thing. Don't know what to do about it.
   */
  updatePointInspectionInfo = (event) =>
  {
    // If the point info isn't active at all, terminate.
    // This condition is important, because this method (actually an event
    // handler) is attached on the document, not to the component.
    // Note that we DO NOT check definition.actuallyVisible, that would be a mistake.
    if (!this.props.allowedVisible)
    {
      return false;
    }

    // The point info may be hidden at this time (definition.actuallyVisible = false),
    // most likely because no point was currently under the mouse. That's ok.
    // We still continue further. We need to find out whether there is still
    // no point under the mouse, or whether there is some point.

    if (
      !this.props.viewerInterfaceForUi.isViewChanging ()
    )
    {
      const lastPickedPointInformation = this.props.viewerInterfaceForUi.getLastPickedPointInformation ();

      // there's some point under the mouse, so update the props!
      // (this will cause the component to be actually visible)
      if (lastPickedPointInformation.pointInformation)
      {
        this.props.updatePointInfo (
          lastPickedPointInformation.pointInformation,
          lastPickedPointInformation.positionBrowserCoordX,
          lastPickedPointInformation.positionBrowserCoordY,
        );
      }
      // for some reason, no point has been picked
      else
      {
        // hide
        this.props.updatePointInfo (null, null, null);
      }
    }
    // if the view is currently being changed, we hide the info
    else
    {
      this.props.updatePointInfo (null, null, null);
    }
  };

  handleMouseOver = (event ) =>
  {
    this.setState (update (this.state,
      {
        isMouseOverElement:
          {
            $set: true,
          },
      }));
  };

  handleMouseOut = (event ) =>
  {
    this.setState (update (this.state,
      {
        isMouseOverElement:
          {
            $set: false,
          },
      }));
  };

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE METHODS
  //////////////////////////////////////////////////////////////////////////////

  static getDerivedStateFromProps (nextProps, prevState)
  {
    if (nextProps.remainInPreviousConfiguration)
    {
      return update (prevState,
        {
          // the info will became permanent, so we will no longer need to check
          // that element is inside the viewport (it will just stay at its
          // current position)
          runElementInViewportCheck:
            {
              $set: false,
            },

          // similar to above: use the previous point info
          pointInformation:
            {
              $set: prevState.pointInformation,
            },
        });
    }
    // standard situation
    else
    {
      return update (prevState,
        {
          // it's necessary to set the flag to true on each prop change, since
          // we need to check that the element will fit onto the screen
          runElementInViewportCheck:
            {
              $set: true,
            },

          pointInformation:
            {
              $set: nextProps.pointInformation,
            },
        });
    }
  }

  componentDidUpdate (prevProps, prevState)
  {
    // FIXME: For some reason, this fucks up React. So commented out.
    // if (this.state.runElementInViewportCheck)
    // {
    //   // Now we check the element is inside the viewport
    //   // (it can overflow from the screen), and potentially correct it so that
    //   // it's inside.
    //   this._ensureElementToBeInsideViewport();
    // }
    // // else: no need to do anything if the flag isn't set, element is inside
    // // the screen and we're happy
  }

  componentDidMount()
  {
    // FIXME: For some reason, this fucks up React. So commented out.
    // necessary to call this here in .componentDidMount() as well,
    // since .componentDidUpdate() where the method is called isn't execute
    // after the first render
    //this._ensureElementToBeInsideViewport();

    // TODO don't register timer for all point info, make a separata class for point inspection or something like that
    // the interval must be relatively small (16-30ms), otherwise the point
    // inspection display would seem laggy
    this._pointInspectionIntervalTimer = setInterval (this.updatePointInspectionInfo, 30);

    ////////////////////////////////
    // MOUSE OVER ELEMENT DETECTION
    ////////////////////////////////

    // We need an information whether the mouse is currently over the element
    // or not. For some reason, attaching these event listeners in the render
    // function didn't work, so we do it like this.

    // safety check
    if (!this._pointInfoElementRef.current)
    {
      throw new Error("Info element ref not available, which is a problem - we cannot register mouse events. Make sure that the render method always returns some element.");
    }

    // (we're actually using enter/leave events, not over/out, beware of that)
    this._pointInfoElementRef.current.addEventListener("mouseenter", this.handleMouseOver);
    this._pointInfoElementRef.current.addEventListener("mouseleave", this.handleMouseOut);
  }

  componentWillUnmount()
  {
    clearInterval (this._pointInspectionIntervalTimer);

    this._pointInfoElementRef.current.removeEventListener("mouseenter", this.handleMouseOver);
    this._pointInfoElementRef.current.removeEventListener("mouseleave", this.handleMouseOut);
  }

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Creates an array of <PointInfoItem>, each of it represents one piece
   * of information about the point, e.g. we'll have one <PointInfoItem> for
   * X position, one <PointInfoItem> for Y position, one <PointInfoItem>
   * for Z position etc.
   *
   * @param   {?PointInformation}     pointInformation  information about a point
   * @returns {ReactNode|ReactNode[]}                   array of <PointInfoItem>
   * @private
   */
  _createPointInfoItemsFromPointInformation (pointInformation)
  {
    if (!pointInformation)
    {
      return null;
    }

    // Note: Some of these attributes were not tested whether they display
    // correctly or not, since they aren't yet implemented
    // (e.g. edge of flight line).

    const pointInfoItems = [];

    const ITEM_GROUP_NAMES_WIDTH = "3rem";

    if (pointInformation.position)
    {
      const xName = "X";
      const yName = "Y";
      const zName = "Z";

      pointInfoItems.push (
        <PointInfoItem key={xName} itemName={xName} itemValue={pointInformation.positionOriginal.x} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} />,
        <PointInfoItem key={yName} itemName={yName} itemValue={pointInformation.positionOriginal.y} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} />,
        <PointInfoItem key={zName} itemName={zName} itemValue={pointInformation.positionOriginal.z} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} />,
      );
    }

    // TODO For now, we'll display only position.
    //      When we add option to UI to turn on/off which attributes will be displayed in inspection,
    //      we'll uncomment the code.
    // TODO Do not delete the following oce!!!
    // if (pointInformation.color)
    // {
    //   const rName = "R";
    //   const gName = "G";
    //   const bName = "B";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={rName} itemName={rName} itemValue={pointInformation.color.x} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} decimalParts={0} />,
    //     <PointInfoItem key={gName} itemName={gName} itemValue={pointInformation.color.y} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} decimalParts={0} />,
    //     <PointInfoItem key={bName} itemName={bName} itemValue={pointInformation.color.z} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.normal)
    // {
    //   const nxName = "nX";
    //   const nyName = "nY";
    //   const nzName = "nZ";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={nxName} itemName={nxName} itemValue={pointInformation.normal.z} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} />,
    //     <PointInfoItem key={nyName} itemName={nyName} itemValue={pointInformation.normal.y} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} />,
    //     <PointInfoItem key={nzName} itemName={nzName} itemValue={pointInformation.normal.z} nameCssWidth={ITEM_GROUP_NAMES_WIDTH} />,
    //   );
    // }
    //
    // if (pointInformation.intensity)
    // {
    //   const intensityName = "intensity";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={intensityName} itemName={intensityName} itemValue={pointInformation.intensity} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.returnNumber)
    // {
    //   const returnNumberName = "Return Number";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={returnNumberName} itemName={returnNumberName} itemValue={pointInformation.returnNumber} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.numberOfReturns)
    // {
    //   const numberOfReturnsName = "Number of Returns";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={numberOfReturnsName} itemName={numberOfReturnsName} itemValue={pointInformation.numberOfReturns} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.scanDirectionFlag)
    // {
    //   const scanDirectionFlagName = "Scan Direction Flag";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={scanDirectionFlagName} itemName={scanDirectionFlagName} itemValue={pointInformation.scanDirectionFlag} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.edgeOfFlightLine)
    // {
    //   const edgeOfFlightLineName = "Edge of Flight Line";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={edgeOfFlightLineName} itemName={edgeOfFlightLineName} itemValue={pointInformation.edgeOfFlightLine} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.classification)
    // {
    //   const classificationName = "Classification";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={classificationName} itemName={classificationName} itemValue={pointInformation.classification} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.scanAngleRank)
    // {
    //   const scanAngleRankName = "Scan Angle Rank";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={scanAngleRankName} itemName={scanAngleRankName} itemValue={pointInformation.scanAngleRank} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.userData)
    // {
    //   const userDataName = "User Data";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={userDataName} itemName={userDataName} itemValue={pointInformation.userData} decimalParts={0} />,
    //   );
    // }
    //
    // if (pointInformation.pointSourceId)
    // {
    //   const pointSourceIdName = "Point Source ID";
    //
    //   pointInfoItems.push (
    //     <PointInfoItem key={pointSourceIdName} itemName={pointSourceIdName} itemValue={pointInformation.pointSourceId} decimalParts={0}/>,
    //   );
    // }

    return pointInfoItems;
  }

  render()
  {
    /////////////////////////////////////////////////
    // VISIBILITY DETERMINATION
    /////////////////////////////////////////////////

    // Note: we're using point information from props, not from definition!
    // That's because when .remainInPreviousConfiguration is true, then
    // point information in props are up to date, but we don't want up to date
    // point information in that case
    if (this.props.remainInPreviousConfiguration)
    {
      // same as below, but we want to render even when the mouse is over
      // the info element, which is a little tricky since element is also
      // a part of the UI
      this._actuallyVisible = this.props.isMouseOverDocument && (!this.props.isMouseOverUi || this.state.isMouseOverElement) && this.state.pointInformation;
    }
    else
    {
      // we render if the mouse is inside the document window,
      // NOT on any UI element, and we have some point info available
      this._actuallyVisible = this.props.isMouseOverDocument && !this.props.isMouseOverUi && this.state.pointInformation;
    }

    // necessary to extract these, see below
    const bareElementProps =
      {
        className: classNames (
          "point-info",
        ),

        ref: this._pointInfoElementRef,
      };

    if (!this._actuallyVisible)
    {
      // the element shouldn't be visible, but we absolutely need it to render
      // on the first render because we're attaching event listeners in the
      // .componentDidMount(), and they won't be attached if the render method
      // producs nothing. So we return an empty, invisible container. It's
      // important to use the bare element props so the React will reuse this
      // element when it will be rendering normally. Otherwise, React would
      // throw this element away (problem since we would have events attached
      // to it) and would create a new element for content (without events
      // attached!).
      return (
        <div
          {...bareElementProps}
          style={{
            display: "none",
          }}
        ></div>
      );
    }

    /////////////////////////////////////////////////
    // STANDARD RENDER
    /////////////////////////////////////////////////

    // We'll use inline style to set element's position.
    // Notice that we don't care whether the element fits onto the screen or not,
    // because we cannot do anything about it anyway since element may not have
    // been rendered yet, so we don't know its width and height (so we cannot
    // find out whether it fits onto the screen or not). That is handled
    // in .componentDidUpdate().
    const elementPositionStyle =
      {
        left: this.state.elementPosition.x,
        top: this.state.elementPosition.y,
      };

    const pointerEventsStyle =
      {
        // This is important! When the element has pointer events and
        // the user quickly moves mouse over it, it will all became fucked
        // up. Since the mouse is over the element, the viewer won't
        // receive any mouse events, thus last picking point will remain
        // the same. Moreover, when the user moves mouse out from
        // the element, somehow the damn thing doesn't register that
        // the mouse is out of UI.
        // Well, it's just fucked up (or I fucked up somewhere).
        // If we ever need pointer events, we may consider picking the
        // point under mouse explicitly from UI and not retrieving the
        // last picked point (which may not be up-to-date).
        // Note: even though, we set it to auto when we shall remain in previous
        // configuration, since in that case, the point inspection "doesn't happen",
        // so the described problems don't appear.
        pointerEvents: this.props.remainInPreviousConfiguration ? "auto" : "none",
      };

    return (
      <div
        {...bareElementProps}
        style={{
          ...elementPositionStyle,
          ...pointerEventsStyle,
        }}
      >
        <div  className="point-info__content">
          {
            this._createPointInfoItemsFromPointInformation (this.state.pointInformation)
          }
        </div>
      </div>
    )
  }
}

/**
 * A single item in the point info window (element). Used by .render() of
 * PointInfo.
 */
class PointInfoItem extends Component
{
  static propTypes =
    {
      visible: PropTypes.bool,

      // the name of the item displayed
      itemName: PropTypes.string.isRequired,

      // the base value displayed (we call it base because we may format the
      // value in .render() )
      itemValue: PropTypes.any.isRequired,

      // number of decimal numbers for item values that are numbers (formatting)
      decimalParts: PropTypes.number,

      // width of the element that will be displaying name of the item,
      // will be written as inline CSS
      nameCssWidth: PropTypes.string,
    };

  static defaultProps =
    {
      visible: true,

      decimalParts: 3,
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
    let itemValueToDisplay = this.props.itemValue;

    let possiblyLeadingSpace = "";

    // format numbers
    if (typeof this.props.itemValue === "number")
    {
      const isPositiveNumber = (this.props.itemValue >= 0);

      // format to specified decimal parts
      itemValueToDisplay = this.props.itemValue.toFixed (this.props.decimalParts);

      // if it's a positive number, add a space before the number value
      // (we want to have negative and positive numbers "aligned", and having
      // minus sign in case of negative numbers would fuck up such align)
      if (isPositiveNumber)
      {
        possiblyLeadingSpace = <span>&nbsp;</span>;
      }
    }

    return (
      <div className="point-info__content-item">
        <div className="point-info__content-item-name" style={{
          width: this.props.nameCssWidth,
        }}>{this.props.itemName}</div>
        <div className="point-info__content-item-value">{possiblyLeadingSpace}{itemValueToDisplay}</div>
      </div>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PointInfo};
