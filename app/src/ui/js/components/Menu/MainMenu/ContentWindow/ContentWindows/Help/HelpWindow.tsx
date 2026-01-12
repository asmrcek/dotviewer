import React, {Component} from "react";
import PropTypes from "prop-types";
import update from "immutability-helper";
import classNames from "classnames";

import Toggle from "react-toggle";
import NumericInput from "react-numeric-input";
import Select from "react-select";
import Slider, { createSliderWithTooltip } from "rc-slider";
const Range = Slider.Range;

const SliderWithTooltip = createSliderWithTooltip (Slider);

import {ContentWindow} from "../../ContentWindow";
import {ContentSection} from "../../ContentSection";
import {SettingsOptions} from "../../ContentWidgets/SettingOptions";
import {SettingOption} from "../../ContentWidgets/SettingOption";
import {ContentWindowSubClassMixin} from "../../ContentWindowSubClassMixin";
import {PointCloudMaterial} from "../../../../../../../../viewer/js/materials/PointCloudMaterial";
import {ValueVariantTypes} from "../../../../../../../../viewer/js/enums/EnumInfos";
import {StoreObservation} from "../../../../../../../../viewer/js/store/StoreObservation";
import {Enums} from "../../../../../../../../viewer/js/enums/Enums";

////////////////////////////////////////////////////////////////////////////////

/**
 * Renders the Coloring window of the Main Menu.
 *
 * @mixes ContentWindowSubClassMixin
 */
class HelpWindow extends Component
{
  static propTypes =
    {
      ...ContentWindow.propTypesShared,
    };

  static defaultProps =
    {
      ...ContentWindow.defaultPropsShared,
    };

  constructor (props)
  {
    super (props);

    ////////////////////////////////////////////////////////////

    ContentWindowSubClassMixin.call (this);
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
      <ContentWindow
        {...this.props}
        caption="Help"
                     cssClass="help"
        ref={this._showHideSlideComponentRef}
      >
        <ContentSection>
          Welcome to the help section of Dotviewer. Please note that the section is rather provisional and not yet completed.
        </ContentSection>

        <ContentSection caption="Navigation">

          <p>There are 3 types of navigations through which you can control the camera view onto the point cloud. You can choose from them in <span className="menu-path--tool-menu">Tool Menu - Navigation</span>.</p>

          <p><strong className="glyph-icon-orbit--before">Orbit Navigation</strong> is the most usual, standard navigation control type that allows you to freely <span className="navigation-action">rotate</span> the view around a selected <em>target</em>, <span className="navigation-action">pan</span> (move) the camera to sides and <span className="navigation-action">zoom</span>.</p>
          <p><strong className="glyph-icon-fly--before">Fly Navigation</strong> simulates fly-through as in an airplane, and its controls are very similar as in 1st person action games.</p>
          <p><strong className="glyph-icon-drag--before">Drag Navigation</strong> allows you to "drag" the view nearer or further with respect to the place (i.e. a point) you choose.</p>

          <p>Speed of <span className="navigation-action">rotation</span>, <span className="navigation-action">pan</span> and <span className="navigation-action">zoom</span> of all navigation types can be changed in <span className="menu-path--main-menu">Main Menu - Settings - Navigation</span>.</p>

          <h1 className="glyph-icon-orbit--after">Orbit Navigation</h1>
          <p>Orbit Navigation is the most useful for small point clouds or in case you want to explore a part of the point cloud more closely.</p>

          <p>The view always <span className="navigation-action">rotates</span> (orbits) around and <span className="navigation-action">zooms in/out</span> with respect to the selected camera <em className="glyph-icon-target--before">target</em>. You can change the <em>target</em> by clicking on the <span className="menu-path--tool-menu">Tool Menu - Target</span>, and then pick an arbitrary point from the point cloud. Note that when you <span className="navigation-action">pan</span> (move) the camera to sides, the <em>target's</em> position will move as well. The <em>target</em> is visually always at the center of the screen.</p>

          <h3>Controls</h3>
          <ul>
            <li>Drag mouse with <span className="help-control-glyph-mouse--lmb" /> Left Mouse Button pressed to <span className="navigation-action">rotate</span>.</li>
            <li>Drag mouse with <span className="help-control-glyph-mouse--rmb" /> Right Mouse Button pressed to <span className="navigation-action">pan</span>.</li>
            <li>Scroll with <span className="help-control-glyph-mouse--wheel" /> Mouse Wheel or drag forward/backward with <span className="help-control-glyph-mouse--mmb" /> Middle
              Mouse Button pressed to <span className="navigation-action">zoom in/out</span>.
            </li>
            <li>Press <span className="help-control-glyph-key">↑</span>, <span
              className="help-control-glyph-key">↓</span>, <span
              className="help-control-glyph-key">←</span>, <span
              className="help-control-glyph-key">→</span> arrow keys or <span
              className="help-control-glyph-key">W</span>, <span
              className="help-control-glyph-key">S</span>, <span
              className="help-control-glyph-key">A</span>, <span
              className="help-control-glyph-key">D</span> to <span className="navigation-action">pan</span>.
            </li>
          </ul>

          <h1 className="glyph-icon-fly--after">Fly Navigation</h1>
          <p>
            Unlike in Orbit Navigation, Fly Navigation isn't affected by the camera <em>target</em>. You can fly and look wherever you want.
            It's useful for larger point clouds, e.g. landscapes.
          </p>

          <h3>Controls</h3>
          <ul>
            <li>Drag mouse with <span className="help-control-glyph-mouse--lmb" /> Left Mouse Button pressed to <span className="navigation-action">change look direction</span> ("mouse look").</li>
            <li>Drag mouse with <span className="help-control-glyph-mouse--rmb" /> Right Mouse Button pressed to <span className="navigation-action">pan</span>.</li>
            <li>
              Press <span className="help-control-glyph-mouse--mmb" /> Middle Mouse Button to <span className="navigation-action">fly forward</span> or both <span className="help-control-glyph-mouse--lmb-and-rmb" /> Left and Right Mouse Buttons to <span className="navigation-action">fly backward</span>.
              <ul>
                <li>While doing this, you can move the mouse to <span className="navigation-action">change look direction</span>.</li>
              </ul>
            </li>
            <li>Scroll with <span className="help-control-glyph-mouse--wheel" /> Mouse Wheel to <span className="navigation-action">increase/decrease the speed</span> of the flying.</li>
            <li>Press <span className="help-control-glyph-key">←</span> or <span className="help-control-glyph-key">→</span> arrow keys to <span className="navigation-action">strafe</span> sideways.</li>
            <li>Press <span className="help-control-glyph-key">↑</span> or <span className="help-control-glyph-key">↑</span> arrow keys to <span className="navigation-action">fly forward/backwards</span>.</li>
            <li>Press <span className="help-control-glyph-key">PageUp</span> or <span className="help-control-glyph-key">PageDown</span> keys to <span className="navigation-action">fly up/down</span> (vertically).</li>
          </ul>

          <h1 className="glyph-icon-drag--after">Drag Navigation</h1>
          <p>In case of very large point clouds (landscapes), this is the kind of navigation that's the most useful for moving around.</p>

            <p>Just click on a distant point from the point cloud and <span className="navigation-action">drag the view</span> towards you to quickly "move" to that place, or
              similarly in opposite direction (click on a point that is near and <span className="navigation-action">drag the view</span> "out of the screen").</p>

            <p>The navigation is affected by selected camera <em>target</em> (i.e. <span className="navigation-action">rotation</span> and <span className="navigation-action">zoom</span> are affected), but unlike in Orbit Navigation, the <em>target</em> isn't visually
              fixed to the center of the screen.</p>


          <h3>Controls</h3>
          <ul>
            <li>Click on a point from the point cloud and drag mouse with <span className="help-control-glyph-mouse--lmb" /> Left Mouse Button pressed to <span className="navigation-action">drag the view</span> (i.e. the point cloud) nearer/further.</li>
            <li>Drag mouse with <span className="help-control-glyph-mouse--rmb" /> Right Mouse Button pressed to <span className="navigation-action">rotate</span>.</li>
            <li>Scroll with <span className="help-control-glyph-mouse--wheel" /> Mouse Wheel or drag forward/backward with <span className="help-control-glyph-mouse--mmb" /> Middle Mouse Button pressed to <span className="navigation-action">zoom in/out</span>.</li>
            <li>Press <span className="help-control-glyph-key">↑</span>, <span
              className="help-control-glyph-key">↓</span>, <span
              className="help-control-glyph-key">←</span>, <span
              className="help-control-glyph-key">→</span> arrow keys or <span
              className="help-control-glyph-key">W</span>, <span
              className="help-control-glyph-key">S</span>, <span
              className="help-control-glyph-key">A</span>, <span
              className="help-control-glyph-key">D</span> to <span className="navigation-action">pan</span>.
            </li>
          </ul>

        </ContentSection>

        <ContentSection caption="Measurements">
          <p>You can perform various types of measurements in the point cloud.</p>

          <h3>Creating a new measurement (Point, Distance, Angle, Area)</h3>
          <ul>
            <li>Choose from available measurement types in <span className="menu-path--tool-menu">Tool Menu - Measurements</span> to <span className="navigation-action">create</span> a new measurement and make it active.</li>
            <li>To <span className="navigation-action">add</span> a point from the point cloud into the measurement, click on it using <span className="help-control-glyph-mouse--rmb" /> Left Mouse Button.</li>
            <li>To <span className="navigation-action">delete</span> the last added point, press <span className="help-control-glyph-key">Backspace</span>.</li>
            <li>
              To <span className="navigation-action">finish</span> the measurement, press <span className="help-control-glyph-mouse--rmb" /> Right Mouse Button.
              <ul>
                <li>The measurement will no longer be active, but it will remain visible in the point cloud.</li>
                <li>You will be able to <span className="navigation-action">modify</span> the measurement anytime later.</li>
              </ul>
            </li>
            <li>
              To <span className="navigation-action">abort</span> the measurement, press <span className="help-control-glyph-key">Esc</span>.
              <ul>
                <li>The whole measurement will be deleted and won't remain visible in the point cloud.</li>
              </ul>
            </li>
          </ul>

          <h3>Creating a new measurement (Volume)</h3>
          <p>
            The volume is measured using a box which can be moved and resized the same way as <strong>Limitbox</strong> can be.
          </p>

          <h3>Modifying an existing measurement</h3>
          <ul>
            <li>Drag a point from the measurement with <span className="help-control-glyph-mouse--lmb" /> Left Mouse Button pressed to <span className="navigation-action">change its position</span> (i.e. drag to the location of different point which you want to have in the measurement instead).</li>
            <li>
              If you decide during the dragging that you don't want to change the position of the point, you can abort the modification by pressing <span className="help-control-glyph-mouse--rmb" /> Right Mouse Button or <span className="help-control-glyph-key">Esc</span>.
              <ul>
                <li>The point will then return to its original position.</li>
              </ul>
            </li>
          </ul>

          <h3>Deleting measurements</h3>
          <p>You can <span className="navigation-action">delete all</span> existing measurements in the point cloud in <span className="menu-path--tool-menu">Tool Menu - Measurements - Delete All</span>.</p>

        </ContentSection>

        <ContentSection caption="Limitbox">

          <p><strong>Limitbox</strong> allows you to limit visibility of a selected part of the point cloud.
            The visibility is limited by an arbitrary sized box you can place anywhere.</p>

          <h1>Limitbox controls</h1>
          <p>
            <ul>
              <li>To <span className="navigation-action">activate</span> the limitbox, click on <span className="menu-path--tool-menu">Tool Menu - Limitbox - Activate</span>.</li>
              <li>To <span className="navigation-action">change size</span> of the limitbox, drag some of its <span className="orange-text">◼ orange handles</span> with <span className="help-control-glyph-mouse--lmb" /> Left Mouse Button pressed.</li>
              <li>To <span className="navigation-action">move</span> the limitbox around, drag some of its <span className="orange-text">◼ orange handles</span> with <span className="help-control-glyph-mouse--rmb" /> Right Mouse Button pressed.</li>
              <li>To <span className="navigation-action">rotate</span> the limitbox, drag some of its rotation axis with <span className="help-control-glyph-mouse--lmb" /> Left Mouse Button pressed.
                <ul>
                  <li>To rotate in X direction, drag the <span className="red-text">red</span> axis.</li>
                  <li>To rotate in Y direction, drag the <span className="green-text">green</span> axis.</li>
                  <li>To rotate in Z direction, drag the <span className="light-blue-text">blue</span> axis.</li>
                  <li>To rotate around an arbitrary axis, drag around the <span className="gray-text">gray sphere</span>.</li>
                </ul>
              </li>
              <li>
                If you don't wish to have the limitbox with its handles and rotation axes visible, you can <span className="navigation-action">hide</span> them using <span className="menu-path--tool-menu">Tool Menu - Limitbox - Hide</span>.
                <ul>
                  <li>The visibility will still be limited by the limitbox, but the limitbox itself won't be visible (this also means
                    you won't be able to <span className="navigation-action">move</span> it, <span className="navigation-action">change</span> its size or <span className="navigation-action">rotate</span> it when it's hidden). You can make the limitbox <span className="navigation-action">visible</span> again
                    by clicking <span className="menu-path--tool-menu">Tool Menu - Limitbox - Show</span>.</li>
                </ul>
              </li>
              <li>To <span className="navigation-action">reset</span> the limitbox, click <span className="menu-path--tool-menu">Tool Menu - Limitbox - Reset</span>.
                <ul>
                  <li>This is useful when you want to limit visibility to the currently visible part of the point cloud.</li>
                </ul>
              </li>
              <li>To <span className="navigation-action">deactivate</span> the limitbox, click <span className="menu-path--tool-menu">Tool Menu - Limitbox - Deactivate</span>.
                <ul>
                  <li>The limitbox will cease to affect visibility of the point cloud.</li>
                </ul>
              </li>
            </ul>
          </p>

          <h1>Limitbox clip types</h1>

          <p>The limitbox can limit visibility in different ways:</p>
          <ul>
            <li>Outside
              <ul>
                <li>the usual clip type which will clip (hide) all points outside of the box</li>
              </ul>
            </li>
            <li>Inside
              <ul>
                <li>will clip (hide) all points inside the box</li>
              </ul>
            </li>
          </ul>

        </ContentSection>

      </ContentWindow>
    );
  }

}


Object.assign (HelpWindow.prototype,
  ContentWindowSubClassMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {HelpWindow};
