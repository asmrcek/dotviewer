import React, {Component} from "react";
import PropTypes from "prop-types";

import {UiPropTypes} from "../../other/UiPropTypes/UiPropTypes";

////////////////////////////////////////////////////////////////////////////////

// TODO Notifications should stack above each other if more of them are displayed at once or something, so some of them don't get covered by others.
// Note: The to-do above is also a reason why we chose not to pass notification
// components directly to ReactDOM.render(), but to the UI component. Doing this,
// we have more flexibility.

////////////////////////////////////////////////////////////////////////////////

/**
 * Constant enum value used for denoting infinite visibility.
 * Technically, it's not an infinite visibility, but I suppose that an year
 * long worth of seconds can count as practically infinite.
 *
 * @type {number}
 */
const INFINITE_VISIBILITY = 30000000;

////////////////////////////////////////////////////////////////////////////////

// We have chosen

/**
 * Allows displaying notification messages that pop out and are automatically
 * hidden after a certain period of time. Used by both UI and 3D viewer.
 */
class Notification extends Component
{
  static propTypes =
    {
      timeUntilVisible: UiPropTypes.numberPositive,
      timeBeingVisible: UiPropTypes.numberPositive,
      timeUntilHidden: UiPropTypes.numberPositive,

      notificationText: PropTypes.node.isRequired,
    };

  static defaultProps =
    {
      // the default setup will make the notification to appear instantly and
      // it will be visible forever (i.e. until closed by the user)

      timeUntilVisible: 0,
      timeBeingVisible: INFINITE_VISIBILITY,
    };

  constructor (props)
  {
    super (props);

    /////////////////////////////////////////
    // STATE
    /////////////////////////////////////////

    this.state =
      {
        // the total time elapsed from the moment when the notification has
        // been created (i.e. first rendered)
        timeFromCreation: 0,
      };

    /////////////////////////////////////////
    // NOTIFICATION LOGIC
    /////////////////////////////////////////

    /**
     * Interval (ms) how often updated will be the timer that manages
     * notification lifecycle behavior. Shouldn't be very high, otherwise
     * opacity change (gradual showing, gradual hiding) will be "jerky", as
     * when one have a low FPS in a game.
     *
     * @type {number}
     */
    const UPDATE_INTERVAL = 30;

    /**
     * So-called time milestones of the notification lifecycle:
     *
     * 1) Visible Milestone
     * - time when the component will became fully visible
     *
     * 2) Start Hiding Milestone
     * - time when the component will start to became hidden
     *
     * 3) Hide Milestone
     * - time when the component will became completely hidden and will
     *   be removed from the list of all notifications
     *
     * The time is given in ms and measured from the creation of the component.
     *
     * Example - visually:
     * timeUntilVisible = 500
     * timeBeingVisible = 2000
     * timeUntilHidden = 1000
     *
     * 0ms                  500ms      2500ms        3500ms
     * |                     |           |             |
     * - - - - - - - - - - - ------------- - - - - - - -
     * |                     |           |             |
     * | component becoming  | fully     | gradually   |
     * | gradually visible   | visible   | becoming    |
     * |                     |           | hidden      |
     * |                     |           |             |
     * creation           visible   start hiding     hide
     *
     * @type {Object.<string,number>}
     * @private
     */
    this._timeMilestones = {};
    this._timeMilestones.visibleMilestone = this.props.timeUntilVisible;

    if (this.props.timeBeingVisible !== INFINITE_VISIBILITY)
    {
      this._timeMilestones.startHidingMilestone = this._timeMilestones.visibleMilestone + this.props.timeBeingVisible;
      this._timeMilestones.hideMilestone = this._timeMilestones.startHidingMilestone + this.props.timeUntilHidden;
    }
    // if infinite visibility, we don't really need to
    // compute startHiding and hideMilestone, since they will never happen
    else
    {
      this._timeMilestones.startHidingMilestone = this._timeMilestones.visibleMilestone + 1;
      this._timeMilestones.hideMilestone = this._timeMilestones.startHidingMilestone + 1;
    }

    // init the timer which manages the notification lifecycle
    this._timer = setInterval (() =>
    {
      // compute current time from creation
      const newTimeFromCreation = this.state.timeFromCreation + UPDATE_INTERVAL;

      // handle lifecycle "events"

      // finish the timer, hide the notifucation
      if (newTimeFromCreation >= this._timeMilestones.hideMilestone)
      {
        this._clearTimer (false);
      }
      // finish the timer, but don't hide the notification if it should be
      // visible indefinitely
      else if ((newTimeFromCreation >= this._timeMilestones.visibleMilestone) && (this.props.timeBeingVisible === INFINITE_VISIBILITY))
      {
        this._clearTimer (true);
      }
      // otherwise just update the time in the definition (will trigger render which
      // will take care of correctly displaying things)
      else
      {
        this.setState (
          {
            timeFromCreation: newTimeFromCreation,
          }
        );
      }
    }, UPDATE_INTERVAL);
  }

  /**
   * Shall be called at least once.
   *
   * @param {Ui} uiComponent    reference to the main UI component
   */
  static init (uiComponent)
  {
    Notification._uiComponent = uiComponent;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // LIFECYCLE METHODS
  //////////////////////////////////////////////////////////////////////////////

  componentWillUnmount()
  {
    this._clearTimer();
  }

  //////////////////////////////////////////////////////////////////////////////
  // NOTIFICATION METHODS
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Removes notification from the list of active notifications.
   *
   * @private
   */
  _removeNotification()
  {
    Notification._notifications.splice (Notification._notifications.indexOf(this), 1);

    Notification._uiComponent.forceUpdate();
  }

  /**
   * Clears timer that manages the notification's behavior such as gradually
   * becoming visible, being visible, gradually becoming hidden.
   *
   * @param   {boolean} [visibleAfterClear]   TRUE if the notification shall remain visible after the timer is cleared
   * @private
   */
  _clearTimer (visibleAfterClear)
  {
    if (this._timer !== null)
    {
      clearInterval (this._timer);

      this.setState (
        {
          timeFromCreation: visibleAfterClear ? this._timeMilestones.visibleMilestone : this._timeMilestones.hideMilestone,
        }
      );
    }

    // the notification is "finished", so we can remove it from the list of
    // all notifications
    if (!visibleAfterClear)
    {
      this._removeNotification();
    }
  }

  /**
   * Utility math method that computes how much of the given interval does
   * the provided value cover. It's like computing parameter for a line or
   * line segment in math. Used in notification's opacity computations.
   *
   * Example:
   * value = 10
   * intervalStart = 5
   * intervalEnd = 25
   *
   * -> returns 0.25
   *
   * In other words, the value covers 25% of the interval. Visually:
   *
   * 0    5   10    15    20    25
   * -------------------------------
   *      |     v               |
   *      |                     |
   *     start                e nd
   *
   * @param   {number} value          value for which we compute "coverage"
   * @param   {number} intervalStart  start of the interval
   * @param   {number} intervalEnd    end of the interval
   * @returns {number}
   * @private
   */
  _computeFractionInInterval (value, intervalStart, intervalEnd)
  {
    return ((value - intervalStart) / (intervalEnd - intervalStart));
  }

  /**
   * Computes the current value of the notification element's opacity.
   * Used for gradually showing/hiding the notification.
   *
   * @param   {boolean} visibleOnFinish   determines "direction" of the opacity change, i.e. if it will be increased or decreased
   * @returns {number}
   * @private
   */
  _computeOpacity (visibleOnFinish)
  {
    let opacity;

    // hidden -> visible (opacity increasing)
    if (visibleOnFinish)
    {
      opacity = this._computeFractionInInterval (this.state.timeFromCreation, 0, this._timeMilestones.visibleMilestone);
    }
    // visible -> hidden (opacity decreasing)
    else
    {
      opacity = (1 - this._computeFractionInInterval (this.state.timeFromCreation, this._timeMilestones.startHidingMilestone, this._timeMilestones.hideMilestone));
    }

    return opacity;
  }

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleClose = () =>
  {
    this._clearTimer();
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    ////////////////////////////////
    // OPACITY COMPUTATION
    ////////////////////////////////

    // Opacity change computation for gradually showing and hiding "events".

    let opacity;

    // Note: beware of the order of the if-branches, it's important!

    // is fully hidden
    if (this.state.timeFromCreation >= this._timeMilestones.hideMilestone)
    {
      return null;
    }
    // is being gradually hidden
    else if (this.state.timeFromCreation >= this._timeMilestones.startHidingMilestone)
    {
      opacity = this._computeOpacity (false);
    }
    // is fully visible
    else if (this.state.timeFromCreation >= this._timeMilestones.visibleMilestone)
    {
      opacity = 1;
    }
    // is being gradually visible
    else
    {
      opacity = this._computeOpacity (true);
    }

    ////////////////////////////////
    // ACTUAL RENDER
    ////////////////////////////////

    return (
      <div className="notification">
        <div className="notification__content"
             style={{opacity: opacity}}>
          <div className="notification__content-text">{this.props.notificationText}</div>
          <div className="notification__content-control" onClick={this.handleClose}>✖</div>
        </div>
      </div>
    )
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Retrieves list of all active notifications. API method used by the UI to
   * get all created notifications so they can be rendered.
   *
   * @returns {Notification[]}
   */
  static getAllNotifications()
  {
    return Notification._notifications;
  }

  /**
   * Displays a notification with the specified text. API method for the whole
   * application (used by both UI and viewer).
   *
   * @param {LocalizationTextDefinition}  notificationText      text definition of what should be displayed in the notification
   * @param {Object.<string,*>}           [notificationProps]   props that will be passed to the created Notification component (can specify time until visible, time until hidden etc.)
   */
  static displayNotification (notificationText, notificationProps = {})
  {
    ///////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////

    if (!Notification._uiComponent)
    {
      throw new Error("Notification system hasn't been initialized with reference to the UI component.");
    }

    ///////////////////////////////////

    const notification = <Notification {...notificationProps}
                              notificationText={notificationText()} />;

    Notification._notifications.push (notification);

    Notification._uiComponent.forceUpdate();
  }

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * List of all active notifications.
   *
   * @type {Notification[]}
   * @private
   */
  static _notifications = [];

  /**
   * Reference to the main UI component.
   *
   * @type {Ui}
   * @private
   */
  static _uiComponent = null;
}

////////////////////////////////////////////////////////////////////////////////

export {Notification};
