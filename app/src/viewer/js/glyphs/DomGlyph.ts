import {
  Vector2,
  Vector3,
  Matrix4, Box2, Frustum,
} from "three";

import {generateRandomNumberInRange, MiscUtils} from "../utils/MiscUtils";
import {
  computeFrustumInObjectSpace,
  isPointInsideViewport,
  RenderingUtils
} from "../utils/RenderingUtils";
import {DebugText} from "../other/DebugText";

////////////////////////////////////////////////////////////////////////////////

/**
 * [DEV] Generates random array with 3 elements representing 3D position.
 *
 * @returns {[number,number,number]}
 */
function random3dPosition()
{
  const LOW = -5;
  const HIGH = 5;

  return [
    generateRandomNumberInRange(LOW, HIGH),
    generateRandomNumberInRange(LOW, HIGH),
    generateRandomNumberInRange(LOW, HIGH),
  ];
}

/**
 * Prototype of text glyph implementation that uses HTML DOM element to display
 * text. Alternative to TextGlyph.js.
 *
 * Works ok for 50 glyphs at once. Tried 500 glyphs at once and was quite ok,
 * but I think speed started to suffer. We probably
 * should use it only for annotations or some interactive stuff, and let
 * good old TextGlyph.js handle displaying graph edge lengths etc.
 *
 * (The question is how would TextGlyph.js perform when there would be 500
 * instances of it... maybe it would be equally bad or even worse, since that
 * would yield 500 extra textures... haven't tested it...)
 */
class DomGlyph
{
  // FIXME I think the name is misleading, it's actually NOT an inverse of projection matrix?
  /**
   *
   * @type {Matrix4}
   * @private
   */
  static _cameraInverseProjectionMatrix = new Matrix4();

  /**
   *
   * @type {number}
   * @private
   */
  static _cameraInverseProjectionMatrixFrameId = -1;

  static _frustum = new Frustum();

  constructor (
    {
      masterCamera,
      applicationWindow,
      caption,
      parentHtmlElement
    })
  {
    ////////////////////////////////////////////////
    // APP REFERENCES
    ////////////////////////////////////////////////

    /**
     * @type {MasterCamera}
     */
    this._masterCamera = masterCamera;

    /**
     * @type {ApplicationWindow}
     */
    this._applicationWindow = applicationWindow;

    ////////////////////////////////////////////////
    // POSITION AND TEXT
    ////////////////////////////////////////////////

    /**
     * 3D position of the point which the annotation is associated with.
     *
     * @type {Vector3}
     */
    this.position = new Vector3 (...random3dPosition ());

    /**
     * Position of glyph on the screen, in window coordinates.
     *
     * @type {Vector3}
     * @private
     */
    this._screenPosition = new Vector3 ();

    // TODO currently no way to update annotation caption
    // TODO caption is misleading name, should differentiate between caption and annotation text?
    /**
     * @type {string}
     * @private
     */
    this._caption = caption;

    /**
     * Indicates whether the point which the annotation is associated with
     * projected onto the visible part of the screen.
     *
     * @type {boolean}
     * @private
     */
    this._visibleInViewport = false;

    ////////////////////////////////////////////////
    // DOM CONTAINER ELEMENT
    ////////////////////////////////////////////////


    /**
     * Scale of the DOM element.
     *
     * @type {number}
     * @private
     */
    this._domContainerScale = 1;

    // TODO if/when we convert to React component, the following section
    //      will be, of course, handled differently

    /**
     * Annotation glyph.
     *
     * @type {HTMLElement}
     */
    this._domContainer = document.createElement ("div");

    Object.assign (this._domContainer.style,
      {
        display: "none",
      });

    this._domContainer.classList.add("annotation");

    this._domContainer.innerHTML = this._caption;

    parentHtmlElement.appendChild (this._domContainer);
  }

  update()
  {
    // skip each other frame
    // if (this._masterCamera.getCurrentFrame() % 2 !== 0)
    // {
    //   return;
    // }

    this._updatePositionAndVisibility();
  }

  // TODO Maybe use https://github.com/mrdoob/three.js/blob/master/examples/js/renderers/CSS2DRenderer.js?
  // But it would need to be copied and edited manually, it e.g. doesn't support frustum culling like we do now.
  _updatePositionAndVisibility()
  {
    this._updateCameraInverseProjectionMatrix();

    const frustum = DomGlyph._frustum.setFromMatrix(DomGlyph._cameraInverseProjectionMatrix);

    const visibleInViewportPrev = this._visibleInViewport;

    if (frustum.containsPoint(this.position.clone()))
    {
      this._visibleInViewport = true;

      // project point, i.e. 3d -> NDC transformation
      this._screenPosition
          .copy (this.position)
          .applyMatrix4 (DomGlyph._cameraInverseProjectionMatrix);

      // NDC -> viewport transformation
      this._screenPosition.x = (this._screenPosition.x + 1) / 2 * this._applicationWindow.displayWindowWidth;
      this._screenPosition.y = -(this._screenPosition.y - 1) / 2 * this._applicationWindow.displayWindowHeight;
      // (we don't need to manipulate with z)

      this._setScreenPosition();

      // element wasn't visible, but should be now
      if (!visibleInViewportPrev)
      {
        this._setVisibility (true);
      }

      // (will work only for 1 annotation)
      //DebugText.print("DOMgl: visible", "domgl");
    }
    else
    {
      // element was visible, but shouldn't be now
      if (visibleInViewportPrev)
      {
        this._setVisibility (false);
      }

      // (will work only for 1 annotation)
      //DebugText.print("DOMgl: invisible", "domgl");
    }

    // // project point, i.e. 3d -> NDC transformation
    // this._screenPosition
    //     .copy (this.position)
    //     .applyMatrix4 (DomGlyph._cameraInverseProjectionMatrix);
    //
    // const visibleInViewportPrev = this._visibleInViewport;
    //
    // // Would be cleaner to check whole DOM element box for collision with
    // // viewport, but it's more costly, so just check if the point has projected
    // // onto the screen.
    // // TODO alternatively, if we have camera frustum available (we may have it
    // //      from PointCloud.js (see its .update() ), we can check 3D position
    // //      of point against frustum. Then we don't need to project to know
    // //      whether point projects onto the screen or not. But if it does,
    // //      we of course still have to compute projected coords, so hard to tell
    // //      now if it would be better.
    // this._visibleInViewport = isPointInsideViewport (this._screenPosition);
    //
    // if (this._visibleInViewport)
    // {
    //   // NDC -> viewport transformation
    //   this._screenPosition.x = (this._screenPosition.x + 1) / 2 * this._applicationWindow.displayWindowWidth;
    //   this._screenPosition.y = -(this._screenPosition.y - 1) / 2 * this._applicationWindow.displayWindowHeight;
    //   // (we don't need to manipulate with z)
    //
    //   this._setScreenPosition();
    //
    //   // element wasn't visible, but should be now
    //   if (!visibleInViewportPrev)
    //   {
    //     this._setVisibility (true);
    //   }
    // }
    // else
    // {
    //   // element was visible, but shouldn't be now
    //   if (visibleInViewportPrev)
    //   {
    //     this._setVisibility (false);
    //   }
    // }
  }

  _updatePositionAndVisibilityOLD()
  {
    this._updateCameraInverseProjectionMatrix();

    // project point, i.e. 3d -> NDC transformation
    this._screenPosition
        .copy (this.position)
        .applyMatrix4 (DomGlyph._cameraInverseProjectionMatrix);

    const visibleInViewportPrev = this._visibleInViewport;

    // Would be cleaner to check whole DOM element box for collision with
    // viewport, but it's more costly, so just check if the point has projected
    // onto the screen.
    // TODO alternatively, if we have camera frustum available (we may have it
    //      from PointCloud.js (see its .update() ), we can check 3D position
    //      of point against frustum. Then we don't need to project to know
    //      whether point projects onto the screen or not. But if it does,
    //      we of course still have to compute projected coords, so hard to tell
    //      now if it would be better.
    this._visibleInViewport = isPointInsideViewport (this._screenPosition);

    if (this._visibleInViewport)
    {
      // NDC -> viewport transformation
      this._screenPosition.x = (this._screenPosition.x + 1) / 2 * this._applicationWindow.displayWindowWidth;
      this._screenPosition.y = -(this._screenPosition.y - 1) / 2 * this._applicationWindow.displayWindowHeight;
      // (we don't need to manipulate with z)

      this._setScreenPosition();

      // element wasn't visible, but should be now
      if (!visibleInViewportPrev)
      {
        this._setVisibility (true);
      }
    }
    else
    {
      // element was visible, but shouldn't be now
      if (visibleInViewportPrev)
      {
        this._setVisibility (false);
      }
    }
  }

  /**
   *
   * @param   {boolean} visible
   * @private
   */
  _setVisibility (visible)
  {
    this._domContainer.style.display = visible ? "" : "none";
  }

  /**
   *
   * @private
   */
  _setScreenPosition()
  {
    this._domContainer.style.transform = `translate(${this._screenPosition.x}px, ${this._screenPosition.y}px) scale(${this._domContainerScale})`;
  }

  _updateCameraInverseProjectionMatrix()
  {
    // we don't have valid inverse projection matrix for this frame yet
    // TODO: It's not necessary to compute inverse proj matrix for each frame,
    //       just when camera changes... but whatever, that's a small computation
    if (this._masterCamera.getCurrentFrame() !== DomGlyph._cameraInverseProjectionMatrixFrameId)
    {
      DomGlyph._cameraInverseProjectionMatrixFrameId = this._masterCamera.getCurrentFrame();

      DomGlyph._cameraInverseProjectionMatrix.multiplyMatrices (
        this._masterCamera.getCameraThree().projectionMatrix,
        this._masterCamera.getCameraThree().matrixWorldInverse
      );
    }
  }

  //////////////////////////////////////////////////////////////////////////////
  // [DEV] initial testing
  //////////////////////////////////////////////////////////////////////////////

  static _dbg_instances = [];

  // call in app main class .update() hook
  static _dbg_update()
  {
    DomGlyph._dbg_instances.forEach(domGlyph => domGlyph.update());
  }

  // call in app main class constructor
  static _dbg_init ({cntInstances = 3, masterCamera, masterRenderer, applicationWindow})
  {
    for (let i = 0; i < cntInstances; i++)
    {
      DomGlyph._dbg_instances.push (new DomGlyph({
        masterCamera,
        applicationWindow,
        caption: (Math.random()*10000).toFixed(3),
        parentHtmlElement: masterRenderer.getRendererWrapperElement(),
      }));
    }
  }

  static _dbg_setScale (scale)
  {
    DomGlyph._dbg_instances.forEach (domGlyph => domGlyph._domContainerScale = scale);
  }
}

// [DEV]
window.domTextInstances = DomGlyph._dbg_instances;

////////////////////////////////////////////////////////////////////////////////

export {DomGlyph};
