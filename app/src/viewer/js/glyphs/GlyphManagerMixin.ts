import {Group, Mesh, Object3D, Raycaster, Vector3,} from "three";
import {Glyph} from "./Glyph";
import {Constructor, SceneGraphNode, Positionable} from "../../../types/types";
import {TextGlyph} from "./TextGlyph";
import {EventfulInterface,} from "../control/EventfulMixin";

////////////////////////////////////////////////////////////////////////////////

// TODO finish refactor

type GlyphManagerOpts =
  {
    /**
     * Scene graph node where glyphs managed by this mixin shall be attached to.
     * Is sometimes set later via setter.
     */
    sceneNodeForGlyphs?: SceneGraphNode,

    /**
     * Glyph used for visualizing an object which uses this mixin.
     */
    visualizationGlyph?: Glyph,

    /**
     * Initial caption that should be displayed in caption glyph.
     */
    caption?: string,

    /**
     * Whether the caption can be displayed.
     */
    displayCaption?: boolean,

    /**
     * Glyph used for displaying caption associated with an object that
     * uses this mixin.
     */
    captionGlyph?: TextGlyph,
  };

type ManagedGlyphTypes = Glyph | Mesh | Glyph[] | Mesh[] | Object3D;

////////////////////////////////////////////////////////////////////////////////

/**
 * Mixin that manages glyphs associated with an object.
 *
 * IMPORTANT:
 * This class is mixed into an object, so it will receive methods like .show(),
 * .hide() etc. Make sure that the object doesn't have those, otherwise they
 * would get overwritten!
 *
 * Actually, no arguments needs to be specified, but it's likely that almost
 * all of them will be.
 */
function GlyphManagerMixin<TBase extends Constructor > (Base: TBase  = Object as any)
{
  abstract class GlyphManagerMixinBase extends Base implements EventfulInterface, Positionable
  {

////////////////////////////////////////////////////////////////////////////////
// --- MIXIN DEPENDENCIES ---
////////////////////////////////////////////////////////////////////////////////

    ////////////////////////////////////////////////////
    // EventfulInterface
    ////////////////////////////////////////////////////

    abstract canReceiveEvents: boolean;
    abstract fireEvent (objectWithHandlerOrArray, eventHandler, event, eventCaller);
    abstract _removeFromEventsReceivers();

    ////////////////////////////////////////////////////
    // Positionable
    ////////////////////////////////////////////////////

    abstract position: Vector3;

////////////////////////////////////////////////////////////////////////////////
// --- MIXIN ---
////////////////////////////////////////////////////////////////////////////////

    //////////////////////////////////////////
    // GLYPHS VARIABLES
    //////////////////////////////////////////

    /**
     * Flag indicating whether the caption glyph is allowed to be displayed.
     */
    private _displayCaption = false;

    get displayCaption()
    {
      return this._displayCaption;
    }

    set displayCaption (value)
    {
      this._displayCaption = value;

      // makes sure that caption is either shown or hidden
      this._ensureCorrectCaptionGlyphVisibility(value);
    }

    // TODO add guards for .captionGlyph (e.g. for case when captionGlyph wasn't passed at start and during runtime, .displayCaption is set to true)?

    /**
     * Glyph used for displaying caption associated with an object that
     * uses this mixin.
     */
    captionGlyph: TextGlyph;

    /**
     * Glyph used for visualizing an object which uses this mixin.
     */
    visualizationGlyph: Glyph;

    /**
     * List of glyphs used by the graph.
     */
    glyphs: Glyph[] = [];

    /**
     * List of meshes used by the graph. These are not interactive, i.e. they're
     * not raycasted.
     */
    simpleGlyphs: Mesh[] = [];

    /**
     * Object which contains all glyphs used for visualization of this class.
     * We have to make an Object3D from our list of glyphs so we can add it into
     * the scene graph so it gets rendered (this.glyphs contains glyphs, but
     * it is not an Object3D so we cannot add it, thus we cannot render it!).
     */
    glyphMeshes = new Group ();

    /**
     * Object that contains simple glyphs.
     */
    simpleGlyphMeshes = new Group ();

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
     */
    allGlyphsNode = new Group();

    /**
     * Scene graph node where glyphs managed by this mixin shall be attached to.
     * Is sometimes set later via setter (e.g. in case of graph nodes).
     */
    sceneNodeForGlyphs: SceneGraphNode;

////////////////////////////////////////////////////////////////////////////////
// --- INITIALIZER ---
////////////////////////////////////////////////////////////////////////////////

    protected initGlyphManagerMixin ({
                                       sceneNodeForGlyphs, // may be set later, not necessarily here
                                       visualizationGlyph,

                                       caption,
                                       displayCaption,
                                       captionGlyph,
                                     }: GlyphManagerOpts = {})
    {
      //////////////////////////////////////////
      // GLYPHS VARIABLES
      //////////////////////////////////////////

      this.displayCaption = displayCaption;

      // TODO add guards for .captionGlyph (e.g. for case when captionGlyph wasn't passed at start and during runtime, .displayCaption is set to true)?

      this.captionGlyph = captionGlyph;
      this.visualizationGlyph = visualizationGlyph;

      this.glyphMeshes.name = "usual glyphs meshes group";
      this.simpleGlyphMeshes.name = "usual glyphs simple meshes group";

      //////////////////////////////////////////
      // ATTACHING TO A SCENE GRAPH NODE
      //////////////////////////////////////////

      this.allGlyphsNode.add (this.glyphMeshes);
      this.allGlyphsNode.add (this.simpleGlyphMeshes);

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

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

    //////////////////////////////////////////////////////////
    // SPECIFIC GLYPHS VISIBILITY
    //////////////////////////////////////////////////////////

    /**
     * Ensures that specific glyphs (e.g. caption) have correct visibility,
     * depending on the passed visibility value and on other stuff (e.g. for
     * caption, we have a flag that specifies whether the caption can be
     * displayed or not).
     *
     * @param   visible   current visibility status for glyphs
     */
    protected _ensureCorrectSpecificGlyphsVisibility (visible: boolean)
    {
      this._ensureCorrectCaptionGlyphVisibility (visible);
    }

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
     * @param   visible   current visibility status for glyphs
     */
    protected _ensureCorrectCaptionGlyphVisibility (visible: boolean)
    {
      if (this.captionGlyph)
      {
        // display caption only if it "shall" be displayed AND if it's allowed
        // to be displayed
        this.captionGlyph.visible = visible && this.displayCaption;
      }
    }

    //////////////////////////////////////////////////////////
    // SPECIFIC GLYPH UPDATES
    //////////////////////////////////////////////////////////

    /**
     * Updates displayed text caption.
     */
    updateCaptionGlyph (captionGlyph: TextGlyph, newCaption?: string, updatePosition?: boolean | Vector3)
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
    }

    //////////////////////////////////////////////////////////
    // RAYCASTING GLYPHS
    //////////////////////////////////////////////////////////

    /**
     * Performs raycasting on each glyph (but not the simple glyphs!).
     *
     * Usually called in .raycast() method of the object that uses this mixin.
     */
    raycastGlyphs (raycaster: Raycaster, intersects: any[])
    {
      this.glyphs.forEach (glyph => glyph.raycast (raycaster, intersects));
    }

    //////////////////////////////////////////////////////////
    // ACCESSORS
    //////////////////////////////////////////////////////////

    getGlyphMeshes()
    {
      return this.glyphMeshes;
    }

    getSimpleGlyphMeshes()
    {
      return this.simpleGlyphMeshes;
    }

    /**
     * Pass null to set empty scene node, otherwise pass valid node.
     */
    setSceneNodeForGlyphs (sceneNodeForGlyphs: SceneGraphNode)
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
    }


    __addOrRemoveGlyph (glyphs: ManagedGlyphTypes, add = true)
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
    }

    addGlyph (glyphs: ManagedGlyphTypes)
    {
      this.__addOrRemoveGlyph (glyphs, true);
    }

    __addGlyph (glyph: ManagedGlyphTypes)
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
    }

    removeGlyph (glyphs: ManagedGlyphTypes)
    {
      this.__addOrRemoveGlyph (glyphs, false);
    }

    __removeGlyph (glyph: ManagedGlyphTypes)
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
    }

    //////////////////////////////////////////////////////////////////////////////
    // SHOWING/HIDING
    //////////////////////////////////////////////////////////////////////////////

    /**
     * Checks whether managed glyphs are currently visible or not.
     */
    areGlyphsVisible()
    {
      return this.allGlyphsNode.visible;
    }

    setVisibility (visible: boolean, visibilityDeterminesEventReceiving = true)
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
    }

    hide (visibilityDeterminesEventReceiving?: boolean)
    {
      this.setVisibility (false, visibilityDeterminesEventReceiving);

      console.log("glyphs hidden", this);
    }

    show (visibilityDeterminesEventReceiving?: boolean)
    {
      this.setVisibility (true, visibilityDeterminesEventReceiving);

      console.log("glyphs shown", this);

      //debugger;
    }

    /**
     * Shows glyphs, but only visually - event receiving, i.e. whether they're
     * active or not, will remain unchanged.
     */
    showVisually ()
    {
      this.show (false);
    }

    /**
     * Hides glyphs, but only visually - event receiving, i.e. whether it's
     * active or not, will remain unchanged.
     */
    hideVisually ()
    {
      this.hide (false);
    }

    turnEventReceivingOn()
    {
      this.canReceiveEvents = true;
    }

    turnEventReceivingOff()
    {
      this.canReceiveEvents = false;
    }

    // setCanReceiveEvents (value)
    // {
    //   this.canReceiveEvents = value;
    // }

    //////////////////////////////////////////////////////////
    // REMOVING GLYPHS
    //////////////////////////////////////////////////////////

    // TODO save old sceneNodeForGlyphs to some hidden tmp variable so we can undo the operation if we want
    removeAllGlyphs ()
    {
      this.setSceneNodeForGlyphs (null);
    }
  }

  return GlyphManagerMixinBase;
}

////////////////////////////////////////////////////////////////////////////////

export {GlyphManagerMixin};
