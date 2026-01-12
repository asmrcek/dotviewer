import * as THREE from "three";
import {EventTypes} from "../control/EventTypes.js";
import {Glyph} from "./Glyph.js";
import {VisualizationAppearance} from "../other/VisualizationAppearance.js";
import {Enums} from "../enums/Enums.js";

////////////////////////////////////////////////////////////////////////////////

// TODO this will be deprecated, events will be moved to graph node event handlers,
// TODO just like we did with box volume event handlers. But I haven't removed this yet
// TODO because we aren't refactoring graphs yet.

/**
 * @mixin
 */
function GraphNodeGlyphKind()
{
  // Don't write anything here, we don't execute this constructor, we just
  // mix methods from the prototype to glyph instances.
  // For further info, see the docs comment at the end of the file.
}

GraphNodeGlyphKind.prototype =
{
  //////////////////////////////////////////////////////////////////////////////

  // IMPORTANT: don't define constructor!!!


  _isParentGraphBeingManipulated ()
  {
    return (
      this.ownerObject.parentGraph &&
      this.ownerObject.parentGraph.isGraphBeingManipulated ()
    );
  },

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  [EventTypes.onMouseOver] (event)
  {
    console.log(this);

    // TODO somehow, the last hidden node in graph insertion seems to receive events and it fucks everything up
    // TODO fixed by adding "this.ownerObject.parentGraph" check; probably not a big deal, it just fires when we are closing the graph insertion, so leave this check here?
    // TODO maybe we can remove the check after we implement .canReceiveEvents properly (we'll set to false when node is removed from graph)
    //if (this.ownerObject.parentGraph && !this.ownerObject.parentGraph.isGraphBeingManipulated())
    if (!this._isParentGraphBeingManipulated())
    {
      this.highlight ();
    }

    // (cannot use super, we must do it in a different way, see docs at the
    // end of the file)
    this.callSuperEvent (EventTypes.onMouseOver, event);
  },

  [EventTypes.onMouseOut] (event)
  {
    console.log(this);

    //if (this.ownerObject.parentGraph && !this.ownerObject.parentGraph.isGraphBeingManipulated())
    if (!this._isParentGraphBeingManipulated())
    {
      this.unhighlight ();
    }

    this.callSuperEvent (EventTypes.onMouseOut, event);
  },

  [EventTypes.onMouseDrag] (event)
  {
    console.log("graph node glyph kind, graph node drag, event: ", event)

    this.callSuperEvent (EventTypes.onMouseDrag, event);
  }
};

////////////////////////////////////////////////////////////////////////////////
// OPTIONS
////////////////////////////////////////////////////////////////////////////////

GraphNodeGlyphKind.Options =
  {
    //////////////////////////////////////////////////////
    // EXPERIMENTAL GRAPH NODE
    //////////////////////////////////////////////////////

    /**
     * Options for experimental graph node - when it's normally visible, not
     * occluded by the pointcloud.
     */
    ExpGraphNodeOptions:
      {
        glyphType: Glyph,
        glyphMixinKind: GraphNodeGlyphKind,

        glyphGeometry: VisualizationAppearance.Geometries.EXP_GRAPH_NODE_GEOMETRY,
        glyphMaterial: VisualizationAppearance.Materials.EXP_GRAPH_NODE_MATERIAL,
        glyphHoverMaterial: VisualizationAppearance.Materials.EXP_GRAPH_NODE_HOVER_MATERIAL,

        glyphSize: new THREE.Vector3 (0.15, 0.15, 0.15),

        glyphScaleMode: Enums.Glyph.GlyphScaleModes.KEEP_SAME_SIZE,
      },

    /**
     * Options for experimental graph node - when it's occluded by the
     * pointcloud.
     */
    ExpGraphNodeOccludedOptions:
      {
        glyphType: Glyph,
        glyphMixinKind: GraphNodeGlyphKind,

        glyphGeometry: VisualizationAppearance.Geometries.EXP_GRAPH_NODE_GEOMETRY,
        glyphMaterial: VisualizationAppearance.Materials.EXP_GRAPH_NODE_OCCLUDED_MATERIAL,
        glyphHoverMaterial: VisualizationAppearance.Materials.EXP_GRAPH_NODE_HOVER_MATERIAL,

        glyphSize: new THREE.Vector3 (0.15, 0.15, 0.15),

        glyphScaleMode: Enums.Glyph.GlyphScaleModes.KEEP_SAME_SIZE,
      },
  };

////////////////////////////////////////////////////////////////////////////////
// DOCS
////////////////////////////////////////////////////////////////////////////////

/*
////////////////////////////////////////////////////////////////////////
// MOTIVATION - WHY USE THIS KIND OF MIXIN?
////////////////////////////////////////////////////////////////////////

We have following problems:
1) We need a way to identify that a glyph represents a graph node (we need this
for MeasurementGraph event handlers).
2) We need a way to specify different event handlers (not all, just some, for
example onMouseOver and onMouseOut) for a glyph that represents a graph node.

The first thing that comes to mind is to create a new GraphNode class that
extends some other glyph class. But that's a problem. If GraphNode will extend
SpriteGlyph, then it MUST use sprites. You see, if we did this, we would lock
GraphNode into specific Glyph subclass (defined in .glyphType property written
in the GlyphOptions object that is used to specify which glyph to create and
with what options). Yeah, it's not such a big issue, but still it's unpleasant.
So inheritance solution is out.

So we'll use a mixin approach. Unfortunately, we cannot use ES6 mixin pattern
(http://justinfagnani.com/2015/12/21/real-mixins-with-javascript-classes/),
from the same reason we cannot use inheritance, we would lock ourselves into
specific Glyph subclass.

We also cannot use the usual pattern of applying mixins using
the Object.assign(), since we don't want to modify the prototype of
whatever Glyph subclass a graph node glyph is - it doesn't make sense
to e.g. mix .onMouseOver() for graph node into SpriteGlyph's prototype, does it?

The final used solution is to mix the contents of our graph node mixin
dynamically to a Glyph subclass instance. That way, we overwrite references
to methods stored on the prototype with our mixin methods, but ONLY for that
particular instance. So, in the Glyph class constructor, we do the following:

//

Glyph
{
  constructor (...)
  {
    ...

    for (let [methodName, methodCallback] of Object.entries(options.glyphMixinKind.prototype))
    {
      this[methodName] = methodCallback.bind (this);
    }

    ...
  }

  ...
}

//

The ... doesn't denote rest parameters, it signalizes standard content not
relevant to this example.
options.glyphMixinKind is GraphNodeGlyphKind in this case.
Binding the methods using .bind is important, since we need to correctly
set "this" for the methods that come from the mixin.

The problem with this approach is that we cannot use "super" in the mixin
methods. For example, we cannot do "super.onMouseOver (event)", even though
we have bound "this" using the .bind.  However, it seems that we can emulate
this by using the Object.getPrototypeOf() like this:

const _super = Object.getPrototypeOf( Object.getPrototypeOf (this) );
_super.onMouseOver.call (this, event);

What we're doing is that we retrieve a prototype of current object prototype,
which should be the super class. And if we know the super class, we can call
its method like usual with .call()

I suspect that this approach may fail in some cases, but in our case, I think
(well, I hope) it will be ok. For the ease of use, calling of super class
event has been extracted into .callSuperMethod() method that is
saved on Glyph.js.

One final note: Don't define constructor for these kind of mixins. It won't be
used, since we only mix methods from the mixin. Furthermore, since we use
Object.entries() to mix all methods from the mixin's prototype to the glyph
instance, defining constructor would cause it to appear in the Object.entries()
as well, which would inevitably result into overwriting glyph's instance
constructor, which we definitely don't want!

It probably goes without saying and you can look at the code, but to be sure:
You have to define mixin in ES5 style, i.e. like this:

function GraphNodeGlyphKind()
{
  // empty
}

GraphNodeGlyphKind.prototype =
{
  onMouseOver (event)
  {
    ...
  },

  onMouseOut (event)
  {
    ...
  },

  ...
}

And that's all.

*/

//////////////////////////////////////////////////////////////////////////////

export {GraphNodeGlyphKind};
