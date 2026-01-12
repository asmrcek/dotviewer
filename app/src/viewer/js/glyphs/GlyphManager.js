import {
  Group,
  Mesh,
  Vector3,
  Raycaster,
} from "three";

import {Glyph} from "./Glyph";

////////////////////////////////////////////////////////////////////////////////

/**
 * Class that manages glyphs associated with an object.
 *
 * IMPORTANT:
 * This class is mixed into an object, so it will receive methods like .show(),
 * .hide() etc. Make sure that the object doesn't have those, otherwise they
 * would get overwritten!
 *
 * Actually, no arguments needs to be specified, but it's likely that almost
 * all of them will be.
 *
 * Formerly "GlyphsForGraph".
 *
 * @param {SceneGraphNode}  [sceneNodeForGlyphs]  scene graph node where glyphs managed by this mixin shall be attached to; is sometimes set later via setter
 * @param {Glyph}           [visualizationGlyph]  glyph used for visualizing an object which uses this mixin
 * @param {string}          [caption]             initial caption that should be displayed in caption glyph
 * @param {boolean}         [displayCaption]      whether the caption can be displayed
 * @param {TextGlyph}       [captionGlyph]        glyph used for displaying caption associated with an object that uses this mixin
 * @mixin
 */
function GlyphManager ({
                           sceneNodeForGlyphs, // may be set later, not necessarily here
                           visualizationGlyph,

                           caption,
                           displayCaption,
                           captionGlyph,
                         })
{
  //////////////////////////////////////////
  // ACCESSORS INIT
  //////////////////////////////////////////

  initAccessors.call (this);

  //////////////////////////////////////////
  // GLYPHS VARIABLES
  //////////////////////////////////////////

  /**
   * Flag indicating whether the caption glyph is allowed to be displayed.
   *
   * @type {boolean}
   */
  this.displayCaption = displayCaption;

  // TODO add guards for .captionGlyph (e.g. for case when captionGlyph wasn't passed at start and during runtime, .displayCaption is set to true)?

  /**
   * Glyph used for displaying caption associated with an object that
   * uses this mixin.
   *
   * @type {TextGlyph}
   */
  this.captionGlyph = captionGlyph;

  /**
   * Glyph used for visualizing an object which uses this mixin.
   *
   * @type {Glyph}
   */
  this.visualizationGlyph = visualizationGlyph;

  /**
   * List of glyphs used by the graph.
   *
   * @type {Glyph[]}
   */
  this.glyphs = [];

  /**
   * List of meshes used by the graph. These are not interactive, i.e. they're
   * not raycasted.
   *
   * @type {Mesh[]}
   */
  this.simpleGlyphs = [];

  /**
   * Object which contains all glyphs used for visualization of this class.
   * We have to make an Object3D from our list of glyphs so we can add it into
   * the scene graph so it gets rendered (this.glyphs contains glyphs, but
   * it is not an Object3D so we cannot add it, thus we cannot render it!).
   *
   * @type {Group}
   */
  this.glyphMeshes = new Group ();
  // [DEV]
  this.glyphMeshes.name = "usual glyphs meshes group";

  /**
   * Object that contains simple glyphs.
   *
   * @type {Group}
   */
  this.simpleGlyphMeshes = new Group ();
  // [DEV]
  this.simpleGlyphMeshes.name = "usual glyphs simple meshes group";

  //////////////////////////////////////////
  // ATTACHING TO A SCENE GRAPH NODE
  //////////////////////////////////////////

  /**
   * Three.js scene graph node that contains all glyphs (that were added via
   * this mixin).
   *
   * Note: beware of applying any transformations on this object, as it will
   * influence all glyphs that it contains. Exercise extreme caution with text
   * glyphs - they can be distorted, e.g. when scale is applied, so really
   * watch out.
   *
   * @type {Group}
   */
  this.allGlyphsNode = new Group();

  this.allGlyphsNode.add (this.glyphMeshes);
  this.allGlyphsNode.add (this.simpleGlyphMeshes);

  /**
   * Scene graph node where glyphs managed by this mixin shall be attached to.
   * Is sometimes set later via setter (e.g. in case of graph nodes).
   *
   * @type {SceneGraphNode}
   */
  this.sceneNodeForGlyphs = sceneNodeForGlyphs;

  if (this.sceneNodeForGlyphs)
  {
    this.sceneNodeForGlyphs.add (this.allGlyphsNode);
  }

  //////////////////////////////////////////
  // INIT
  //////////////////////////////////////////

  this.addGlyph ([visualizationGlyph, captionGlyph]);

  // TODO not sure about the position, but usually we place caption glyph right where object position's is
  this.updateCaptionGlyph (this.captionGlyph, caption, this.position);

  // we suppose that initially, glyphs are visible (thus we pass true)
  this._ensureCorrectSpecificGlyphsVisibility (true);
}

// if we define getters/setters on mixin prototype, they don't get transferred,
// so we have to do it using Object.defineProeprties and call this method
// from constructor (preferably as the first thing that happens, since
// constructor may access variables for which we define getters).
function initAccessors ()
{
  Object.defineProperties (this,
    {
      displayCaption:
        {
          get()
          {
            return this._displayCaption;
          },

          set (value)
          {
            this._displayCaption = value;

            // makes sure that caption is either shown or hidden
            this._ensureCorrectCaptionGlyphVisibility(value);
          },
        },
    });
}

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

// Object.assign (GlyphManager.prototype,
//   {
  //   // DO NOT define getters/setters here, it wouldn't work.
  //   // Use Object.defineProperty/defineProperties in constructor.
  //
  //   //////////////////////////////////////////////////////////
  //   // SPECIFIC GLYPHS VISIBILITY
  //   //////////////////////////////////////////////////////////
  //
  //   /**
  //    * Ensures that specific glyphs (e.g. caption) have correct visibility,
  //    * depending on the passed visibility value and on other stuff (e.g. for
  //    * caption, we have a flag that specifies whether the caption can be
  //    * displayed or not).
  //    *
  //    * @param   {boolean} visible   current visibility status for glyphs
  //    * @private
  //    */
  //   _ensureCorrectSpecificGlyphsVisibility (visible)
  //   {
  //     this._ensureCorrectCaptionGlyphVisibility (visible);
  //   },
  //
  //   /**
  //    * Ensures that caption glyph is either shown or hidden, and takes into the
  //    * account the flag which specifies whether caption glyph can be displayed.
  //    *
  //    * For example:
  //    *
  //    * visible = true, flag .displayCaption = false:
  //    * -> will hide caption glyph, since it's not allowed to be shown, even
  //    * though all other glyphs should be visible
  //    *
  //    * visible = false, flag .displayCaption = false:
  //    * -> will hide caption glyph
  //    *
  //    * visible = true, flag .displayCaption = true:
  //    * -> will show caption glyph
  //    *
  //    * @param   {boolean} visible   current visibility status for glyphs
  //    * @private
  //    */
  //   _ensureCorrectCaptionGlyphVisibility (visible)
  //   {
  //     if (this.captionGlyph)
  //     {
  //       // display caption only if it "shall" be displayed AND if it's allowed
  //       // to be displayed
  //       this.captionGlyph.visible = visible && this.displayCaption;
  //     }
  //   },
  //
  //   //////////////////////////////////////////////////////////
  //   // SPECIFIC GLYPH UPDATES
  //   //////////////////////////////////////////////////////////
  //
  //   /**
  //    * Updates displayed text caption.
  //    *
  //    * @param {TextGlyph}         captionGlyph
  //    * @param {string}            [newCaption]
  //    * @param {boolean|Vector3}   [updatePosition]
  //    */
  //   updateCaptionGlyph (captionGlyph, newCaption, updatePosition)
  //   {
  //     // if (typeof newCaption !== "undefined")
  //     // {
  //     //   this.caption = newCaption;
  //     // }
  //
  //     // update caption rendering
  //     // TODO is this guard necessary?
  //     if (captionGlyph)
  //     {
  //       if (typeof newCaption !== "undefined")
  //       {
  //         captionGlyph.updateText (newCaption);
  //       }
  //
  //       if (updatePosition)
  //       {
  //         if (updatePosition.constructor === Vector3)
  //         {
  //           captionGlyph.updatePosition (updatePosition);
  //         }
  //         else
  //         {
  //           captionGlyph.updatePosition();
  //         }
  //       }
  //     }
  //   },
  //
  //   //////////////////////////////////////////////////////////
  //   // RAYCASTING GLYPHS
  //   //////////////////////////////////////////////////////////
  //
  //   /**
  //    * Performs raycasting on each glyph (but not the simple glyphs!).
  //    *
  //    * Usually called in .raycast() method of the object that uses this mixin.
  //    *
  //    * @param {Raycaster} raycaster
  //    * @param {*[]}       intersects
  //    */
  //   raycastGlyphs (raycaster, intersects)
  //   {
  //     this.glyphs.forEach (glyph => glyph.raycast (raycaster, intersects));
  //   },
  //
  //   //////////////////////////////////////////////////////////
  //   // ACCESSORS
  //   //////////////////////////////////////////////////////////
  //
  //   getGlyphMeshes()
  //   {
  //     return this.glyphMeshes;
  //   },
  //
  //   getSimpleGlyphMeshes()
  //   {
  //     return this.simpleGlyphMeshes;
  //   },
  //
  //   /**
  //    * Pass null to set empty scene node, otherwise pass valid node.
  //    *
  //    * @param {SceneGraphNode} sceneNodeForGlyphs
  //    */
  //   setSceneNodeForGlyphs (sceneNodeForGlyphs)
  //   {
  //     if (sceneNodeForGlyphs)
  //     {
  //       // TODO check if this.allGlyphsNode isn't already attached somewhere?
  //
  //       if (this.sceneNodeForGlyphs)
  //       {
  //         this.sceneNodeForGlyphs.remove (this.allGlyphsNode);
  //       }
  //
  //       this.sceneNodeForGlyphs = sceneNodeForGlyphs;
  //
  //       this.sceneNodeForGlyphs.add (this.allGlyphsNode);
  //
  //       //sceneNodeForGlyphs.add (this.glyphMeshes);
  //       //sceneNodeForGlyphs.add (this.simpleGlyphMeshes);
  //     }
  //     else if (sceneNodeForGlyphs === null)
  //     {
  //       //debugger;
  //
  //       //const par = this.glyphMeshes.parent;
  //
  //       if (this.sceneNodeForGlyphs)
  //       {
  //         this.sceneNodeForGlyphs.remove (this.allGlyphsNode);
  //       }
  //
  //       this.sceneNodeForGlyphs = null;
  //
  //       //this.sceneNodeForGlyphs.parent.remove (this.sceneNodeForGlyphs);
  //
  //       // the scene node where the glyphs are attached is stored in .parent
  //       //this.glyphMeshes.parent.remove (this.glyphMeshes);
  //
  //       //this.simpleGlyphMeshes.parent.remove (this.simpleGlyphMeshes);
  //
  //       //console.log("this.glyphMeshes after removal, their parent: ", par);
  //     }
  //     else
  //     {
  //       throw new Error("No scene node for glyphs defined.");
  //     }
  //   },
  //
  //
  //   __addOrRemoveGlyph (glyphs, add = true)
  //   {
  //     // safety guard against null/undefined values
  //     if (!glyphs)
  //     {
  //       //console.warn("No glyphs passed - cannot add/remove them.");
  //       return;
  //     }
  //
  //     const glyphsArray = (glyphs instanceof Array) ? glyphs : [glyphs];
  //
  //     const callback = add ? this.__addGlyph : this.__removeGlyph;
  //     glyphsArray.forEach (glyph =>
  //     {
  //       //console.log("for each glyph: ", glyph);
  //
  //       // (note: have to use .call to specify this, since in JS, when we store
  //       // reference to member function to variable, it's not bound, i.e. it
  //       // "loses" the this binding)
  //       callback.call (this, glyph);
  //     });
  //   },
  //
  //   /**
  //    *
  //    * @param {Glyph|Mesh|Glyph[]|Mesh[]} glyphs
  //    */
  //   addGlyph (glyphs)
  //   {
  //     this.__addOrRemoveGlyph (glyphs, true);
  //   },
  //
  //   __addGlyph (glyph)
  //   {
  //     if (!glyph)
  //     {
  //       return;
  //     }
  //
  //     //console.log("%c adding glyph: ", "color: lime", glyph);
  //
  //     let glyphList;
  //     let glyphSceneNode;
  //     let objectToInsertIntoSceneNode;
  //
  //     if (glyph instanceof Glyph)
  //     {
  //       glyphList = this.glyphs;
  //       glyphSceneNode = this.glyphMeshes;
  //       objectToInsertIntoSceneNode = glyph.glyphMesh;
  //     }
  //     else
  //     {
  //       glyphList = this.simpleGlyphs;
  //       glyphSceneNode = this.simpleGlyphMeshes;
  //       objectToInsertIntoSceneNode = glyph;
  //     }
  //
  //     glyphList.push (glyph);
  //     glyphSceneNode.add (objectToInsertIntoSceneNode);
  //   },
  //
  //   removeGlyph (glyphs)
  //   {
  //     this.__addOrRemoveGlyph (glyphs, false);
  //   },
  //
  //   __removeGlyph (glyph)
  //   {
  //     if (!glyph)
  //     {
  //       return;
  //     }
  //
  //     //console.log("%c removing glyph: ", "color: red", glyph);
  //
  //     let glyphList;
  //     let glyphSceneNode;
  //     let objectToRemoveFromSceneNode;
  //
  //     if (glyph instanceof Glyph)
  //     {
  //       glyphList = this.glyphs;
  //       glyphSceneNode = this.glyphMeshes;
  //       objectToRemoveFromSceneNode = glyph.glyphMesh;
  //     }
  //     else
  //     {
  //       glyphList = this.simpleGlyphs;
  //       glyphSceneNode = this.simpleGlyphMeshes;
  //       objectToRemoveFromSceneNode = glyph;
  //     }
  //
  //     const pos = glyphList.indexOf (glyph);
  //     if (pos !== -1)
  //     {
  //       glyphList.splice (pos, 1);
  //     }
  //
  //     glyphSceneNode.remove (objectToRemoveFromSceneNode);
  //   },
  //
  //   //////////////////////////////////////////////////////////////////////////////
  //   // SHOWING/HIDING
  //   //////////////////////////////////////////////////////////////////////////////
  //
  //   /**
  //    * Checks whether managed glyphs are currently visible or not.
  //    *
  //    * @returns {boolean}
  //    */
  //   areGlyphsVisible()
  //   {
  //     return this.allGlyphsNode.visible;
  //   },
  //
  //   setVisibility (visible, visibilityDeterminesEventReceiving = true)
  //   {
  //     this.allGlyphsNode.visible = visible;
  //
  //     // although the desired glyph visibility for RENDERING has been achieved
  //     // by setting the appropriate .visible value on the .allGlyphsNode,
  //     // .visible property of glyphs (instances of Glyph) also determines
  //     // whether they can receive events, so we have to set the value for
  //     // all glyphs, otherwise they would be able to receive events, even
  //     // though visually, they would be hidden
  //     this.allGlyphsNode.traverse (obj => obj.visible = visible);
  //
  //     this._ensureCorrectSpecificGlyphsVisibility (visible);
  //
  //     if (visibilityDeterminesEventReceiving)
  //     {
  //       // TODO watch out!!! Is this correct? Do we really want the object that mixes
  //       // this mixin to receive/stop receive events when glyphs change their visibility?
  //       this.canReceiveEvents = visible;
  //     }
  //   },
  //
  //   hide (visibilityDeterminesEventReceiving)
  //   {
  //     this.setVisibility (false, visibilityDeterminesEventReceiving);
  //
  //     console.log("glyphs hidden", this);
  //   },
  //
  //   show (visibilityDeterminesEventReceiving)
  //   {
  //     this.setVisibility (true, visibilityDeterminesEventReceiving);
  //
  //     console.log("glyphs shown", this);
  //
  //     //debugger;
  //   },
  //
  //   //////////////////////////////////////////////////////////
  //   // REMOVING GLYPHS
  //   //////////////////////////////////////////////////////////
  //
  //   // TODO save old sceneNodeForGlyphs to some hidden tmp variable so we can undo the operation if we want
  //   removeAllGlyphs ()
  //   {
  //     this.setSceneNodeForGlyphs (null);
  //   }
  // }
//);

GlyphManager.prototype =
  {
    // UPDATE: this may not longer be the case
    // DO NOT define getters/setters here, it wouldn't work.
    // Use Object.defineProperty/defineProperties in constructor.

    //////////////////////////////////////////////////////////
    // SPECIFIC GLYPHS VISIBILITY
    //////////////////////////////////////////////////////////

    /**
     * Ensures that specific glyphs (e.g. caption) have correct visibility,
     * depending on the passed visibility value and on other stuff (e.g. for
     * caption, we have a flag that specifies whether the caption can be
     * displayed or not).
     *
     * @param   {boolean} visible   current visibility status for glyphs
     * @private
     */
    _ensureCorrectSpecificGlyphsVisibility (visible)
    {
      this._ensureCorrectCaptionGlyphVisibility (visible);
    },

    /**
     * Ensures that caption glyph is either shown or hidden, and takes into the
     * account the flag which specifies whether caption glyph can be displayed.
     *
     * For example:
     *
     * visible = true, flag .displayCaption = false:
     * -> will hide caption glyph, since it's not allowed to be shown, even
     * though all other glyphs should be visible
     *
     * visible = false, flag .displayCaption = false:
     * -> will hide caption glyph
     *
     * visible = true, flag .displayCaption = true:
     * -> will show caption glyph
     *
     * @param   {boolean} visible   current visibility status for glyphs
     * @private
     */
    _ensureCorrectCaptionGlyphVisibility (visible)
    {
      if (this.captionGlyph)
      {
        // display caption only if it "shall" be displayed AND if it's allowed
        // to be displayed
        this.captionGlyph.visible = visible && this.displayCaption;
      }
    },

    //////////////////////////////////////////////////////////
    // SPECIFIC GLYPH UPDATES
    //////////////////////////////////////////////////////////

    /**
     * Updates displayed text caption.
     *
     * @param {TextGlyph}         captionGlyph
     * @param {string}            [newCaption]
     * @param {boolean|Vector3}   [updatePosition]
     */
    updateCaptionGlyph (captionGlyph, newCaption, updatePosition)
    {
      // if (typeof newCaption !== "undefined")
      // {
      //   this.caption = newCaption;
      // }

      // update caption rendering
      // TODO is this guard necessary?
      if (captionGlyph)
      {
        if (typeof newCaption !== "undefined")
        {
          captionGlyph.updateText (newCaption);
        }

        if (updatePosition)
        {
          if (updatePosition.constructor === Vector3)
          {
            captionGlyph.updatePosition (updatePosition);
          }
          else
          {
            captionGlyph.updatePosition();
          }
        }
      }
    },

    //////////////////////////////////////////////////////////
    // RAYCASTING GLYPHS
    //////////////////////////////////////////////////////////

    /**
     * Performs raycasting on each glyph (but not the simple glyphs!).
     *
     * Usually called in .raycast() method of the object that uses this mixin.
     *
     * @param {Raycaster} raycaster
     * @param {*[]}       intersects
     */
    raycastGlyphs (raycaster, intersects)
    {
      this.glyphs.forEach (glyph => glyph.raycast (raycaster, intersects));
    },

    //////////////////////////////////////////////////////////
    // ACCESSORS
    //////////////////////////////////////////////////////////

    getGlyphMeshes()
    {
      return this.glyphMeshes;
    },

    getSimpleGlyphMeshes()
    {
      return this.simpleGlyphMeshes;
    },

    /**
     * Pass null to set empty scene node, otherwise pass valid node.
     *
     * @param {SceneGraphNode} sceneNodeForGlyphs
     */
    setSceneNodeForGlyphs (sceneNodeForGlyphs)
    {
      if (sceneNodeForGlyphs)
      {
        // TODO check if this.allGlyphsNode isn't already attached somewhere?

        if (this.sceneNodeForGlyphs)
        {
          this.sceneNodeForGlyphs.remove (this.allGlyphsNode);
        }

        this.sceneNodeForGlyphs = sceneNodeForGlyphs;

        this.sceneNodeForGlyphs.add (this.allGlyphsNode);

        //sceneNodeForGlyphs.add (this.glyphMeshes);
        //sceneNodeForGlyphs.add (this.simpleGlyphMeshes);
      }
      else if (sceneNodeForGlyphs === null)
      {
        //debugger;

        //const par = this.glyphMeshes.parent;

        if (this.sceneNodeForGlyphs)
        {
          this.sceneNodeForGlyphs.remove (this.allGlyphsNode);
        }

        this.sceneNodeForGlyphs = null;

        //this.sceneNodeForGlyphs.parent.remove (this.sceneNodeForGlyphs);

        // the scene node where the glyphs are attached is stored in .parent
        //this.glyphMeshes.parent.remove (this.glyphMeshes);

        //this.simpleGlyphMeshes.parent.remove (this.simpleGlyphMeshes);

        //console.log("this.glyphMeshes after removal, their parent: ", par);
      }
      else
      {
        throw new Error("No scene node for glyphs defined.");
      }
    },


    __addOrRemoveGlyph (glyphs, add = true)
    {
      // safety guard against null/undefined values
      if (!glyphs)
      {
        //console.warn("No glyphs passed - cannot add/remove them.");
        return;
      }

      const glyphsArray = (glyphs instanceof Array) ? glyphs : [glyphs];

      const callback = add ? this.__addGlyph : this.__removeGlyph;
      glyphsArray.forEach (glyph =>
      {
        //console.log("for each glyph: ", glyph);

        // (note: have to use .call to specify this, since in JS, when we store
        // reference to member function to variable, it's not bound, i.e. it
        // "loses" the this binding)
        callback.call (this, glyph);
      });
    },

    /**
     *
     * @param {Glyph|Mesh|Glyph[]|Mesh[]} glyphs
     */
    addGlyph (glyphs)
    {
      this.__addOrRemoveGlyph (glyphs, true);
    },

    __addGlyph (glyph)
    {
      if (!glyph)
      {
        return;
      }

      //console.log("%c adding glyph: ", "color: lime", glyph);

      let glyphList;
      let glyphSceneNode;
      let objectToInsertIntoSceneNode;

      if (glyph instanceof Glyph)
      {
        glyphList = this.glyphs;
        glyphSceneNode = this.glyphMeshes;
        objectToInsertIntoSceneNode = glyph.glyphMesh;
      }
      else
      {
        glyphList = this.simpleGlyphs;
        glyphSceneNode = this.simpleGlyphMeshes;
        objectToInsertIntoSceneNode = glyph;
      }

      glyphList.push (glyph);
      glyphSceneNode.add (objectToInsertIntoSceneNode);
    },

    removeGlyph (glyphs)
    {
      this.__addOrRemoveGlyph (glyphs, false);
    },

    __removeGlyph (glyph)
    {
      if (!glyph)
      {
        return;
      }

      //console.log("%c removing glyph: ", "color: red", glyph);

      let glyphList;
      let glyphSceneNode;
      let objectToRemoveFromSceneNode;

      if (glyph instanceof Glyph)
      {
        glyphList = this.glyphs;
        glyphSceneNode = this.glyphMeshes;
        objectToRemoveFromSceneNode = glyph.glyphMesh;
      }
      else
      {
        glyphList = this.simpleGlyphs;
        glyphSceneNode = this.simpleGlyphMeshes;
        objectToRemoveFromSceneNode = glyph;
      }

      const pos = glyphList.indexOf (glyph);
      if (pos !== -1)
      {
        glyphList.splice (pos, 1);
      }

      glyphSceneNode.remove (objectToRemoveFromSceneNode);
    },

    //////////////////////////////////////////////////////////////////////////////
    // SHOWING/HIDING
    //////////////////////////////////////////////////////////////////////////////

    /**
     * Checks whether managed glyphs are currently visible or not.
     *
     * @returns {boolean}
     */
    areGlyphsVisible()
    {
      return this.allGlyphsNode.visible;
    },

    setVisibility (visible, visibilityDeterminesEventReceiving = true)
    {
      this.allGlyphsNode.visible = visible;

      // although the desired glyph visibility for RENDERING has been achieved
      // by setting the appropriate .visible value on the .allGlyphsNode,
      // .visible property of glyphs (instances of Glyph) also determines
      // whether they can receive events, so we have to set the value for
      // all glyphs, otherwise they would be able to receive events, even
      // though visually, they would be hidden
      this.allGlyphsNode.traverse (obj => obj.visible = visible);

      this._ensureCorrectSpecificGlyphsVisibility (visible);

      if (visibilityDeterminesEventReceiving)
      {
        // TODO watch out!!! Is this correct? Do we really want the object that mixes
        // this mixin to receive/stop receive events when glyphs change their visibility?
        this.canReceiveEvents = visible;
      }
    },

    hide (visibilityDeterminesEventReceiving)
    {
      this.setVisibility (false, visibilityDeterminesEventReceiving);

      console.log("glyphs hidden", this);
    },

    show (visibilityDeterminesEventReceiving)
    {
      this.setVisibility (true, visibilityDeterminesEventReceiving);

      console.log("glyphs shown", this);

      //debugger;
    },

    //////////////////////////////////////////////////////////
    // REMOVING GLYPHS
    //////////////////////////////////////////////////////////

    // TODO save old sceneNodeForGlyphs to some hidden tmp variable so we can undo the operation if we want
    removeAllGlyphs ()
    {
      this.setSceneNodeForGlyphs (null);
    }

  };

////////////////////////////////////////////////////////////////////////////////

export {GlyphManager};
