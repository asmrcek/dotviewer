import {
  Vector3,
  Line,
} from "three";

import {Glyph} from "./Glyph.js";
import {VisualizationAppearance} from "../other/VisualizationAppearance.js";
import {Enums} from "../enums/Enums.js";

////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * Visualization of edges, used e.g. in distance measurements.
 */
class LineSegmentGlyph extends Glyph
{
  /**
   *
   * @param {Vector3}   positionFirstVertex   the first vertex's position of the line segment
   * @param {Vector3}   positionSecondVertex  the second vertex's position of the line segment
   */
  constructor ({
                 ownerObject, placement, masterCamera, appControl,
                 uiInterfaceForViewer, applicationWindow, options, store,
                 positionFirstVertex, positionSecondVertex,
  })
  {
    ///////////////////////////////////////////
    // SAFETY CHECKS
    ///////////////////////////////////////////

    // placement is not definition of position (Vector3), and it's not
    // an instance of Graph.Edge -> bad!
    // if (placement &&
    //    (placement.constructor !== THREE.Vector3) &&
    //    (placement.constructor !== Graph.Edge))
    // {
    //   throw new Error (`LineSegmentGlyph was not created. It can only stick to
    //   the Graph.Edge object, but the class of passed placement (i.e. future _sticksTo)
    //   object is: ${placement.constructor}`);
    // }

    if (!options)
    {
      console.warn(`No options were passed for the line segment glyph. 
      Default ones will be used.`);

      // note: we could have used default argument to set these options,
      // but we want to be able to print a warning
      options = LineSegmentGlyph.Options.DefaultLineSegmentGlyphOptions;
    }

    ///////////////////////////////////////////
    // MODIFYING GLYPH OPTIONS
    ///////////////////////////////////////////

    let _options = options;

    // first and second vertex of the line segment specified - create such
    // geometry (note: if just one vertex is specified, the default
    // geometry is used)
    if (positionFirstVertex && positionSecondVertex)
    {
      // we don't want to modify the given, default options
      _options = Object.create (options);

      _options.glyphGeometry = VisualizationAppearance.Geometries.createLineSegmentGeometry (positionFirstVertex, positionSecondVertex);
    }

    ///////////////////////////////////////////
    // CONSTRUCTOR
    ///////////////////////////////////////////

    //super ({ownerObject, placement, masterCamera, appControl, uiInterfaceForViewer, options: _options});

    super ({
      ...arguments[0],

      options: _options,
    });

    // Note:
    // the position of the glyph is given by geometry of the mesh,
    // so the ._position is always (0,0,0)
    // However, for visual tweaking purposes, by changing position,
    // we can add some offset for line start)
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // POSITION UPDATING
  //////////////////////////////////////////////////////////////////////////////

  // /**
  //  * There is no actual computation happening - we just copy over the vertices
  //  * of the visualized edge.
  //  *
  //  * @private
  //  */
  // _computeStickedPosition ()
  // {
  //   // just grab positions of the edge vertices
  //   // TODO make sure that Edge class have these accessible
  //   this.glyphMesh.geometry.vertices[0].copy (this._sticksTo.startNode.position);
  //   this.glyphMesh.geometry.vertices[1].copy (this._sticksTo.endNode.position);
  //
  //
  // }

  _computeStickedPosition ()
  {
    // (note: this._sticksTo is guaranteed to have a value,
    // otherwise this method wouldn't be even called)

    if (this._sticksTo.getStickedPositionForGlyph)
    {
      const vertices = this._sticksTo.getStickedPositionForGlyph (this);

      if (!(vertices instanceof Array))
      {
        throw new Error("Line segment cannot stick - getStickedPositionForGlyph() of sticked object haven't returned array of vertices.");
      }

      return vertices;
    }
    else
    {
      throw new Error(".getStickedPositionForGlyph() not implemented for sticked object, line segment cannot stick");
    }
  }

  // TODO maybe in future, it would be nice to add .edgeObject property which
  // will hold reference to Edge visualized by the LineSegmentGlyph
  // TODO then _sticksTo object can theoretically function "normally" with
  // some modifications, i.e. it could be used for translation of the line...
  // but I don't see much use for that now
  /**
   * Updates position of the underlying mesh of the glyph. Special treatment
   * for line segments. Position of the mesh is always (0,0,0) regardless of
   * the line segment vertices positions. We need to modify geometry of line
   * segment directly by changing the geometry.
   *
   * Possible situations and calling examples:
   *
   * 1) ._sticksTo contains some Edge:
   *
   *    updatePosition()
   *
   *    -> line segment glyph will have vertices coordinates
   *    computed by _computeStickedPosition()
   *
   *    Usual case of updating, the line segment glyph vertices will have
   *    same positions as the Edge endpoints.
   *
   * 2) ._sticksTo can be anything (can contain Edge, can be null):
   *
   *    updatePosition(new THREE.Vector3(1,1,1), new THREE.Vector3(3,3,3))
   *
   *    -> line segment from (1,1,1) to (3,3,3)
   *
   *    We have forced the line segment's vertices position to
   *    change to (1,1,1) and (3,3,3).
   *
   * 3) ._sticksTo can be anything (can contain Edge, can be null):
   *
   *    updatePosition(new THREE.Vector3(1,1,1))
   *
   *    -> line segment glyph will change position of its
   *    first vertex to (1,1,1)
   *
   *    We have force updated first vertex, the fact it sticks to Edge did
   *    not interested us.
   *
   * 4) ._sticksTo can be anything (can contain Edge, can be null):
   *
   *    updatePosition(null, new THREE.Vector3(3,3,3))
   *
   *    -> line segment glyph will change position of its
   *    second vertex to (3,3,3)
   *
   *    We have force updated second vertex, the fact it sticks to Edge
   *    did not interested us.
   *
   * 5) ._sticksTo is null
   *    updatePosition()
   *    -> glyph mesh ends up at same position as is the value of first
   *    line segment vertex (in geometry)
   *
   *    This does not happen often, used when we just need to init
   *    position of the Mesh object.

   * @param {Vector3} [newPositionFirstVertex]    new position for a first vertex of the line segment, can be NULL or undefined
   * @param {Vector3} [newPositionSecondVertex]   new position for a second vertex of the line segment, can be NULL or undefined
   */
  updatePosition (newPositionFirstVertex, newPositionSecondVertex)
  {
    const newPositionFirstVertexInitialized = Boolean (newPositionFirstVertex);
    const newPositionSecondVertexInitialized = Boolean (newPositionSecondVertex);
    const newPositionBothNotInitialized = !newPositionFirstVertexInitialized && !newPositionSecondVertexInitialized;

    const lineAttributes = this.glyphMesh.geometry.attributes;

    // if the glyph stick to some Edge AND we did not received exact position
    if (this._sticksTo && newPositionBothNotInitialized)
    {
      // compute new coordinates for vertices of this glyph
      const verticesPositions = this._computeStickedPosition();

      lineAttributes.position.setXYZ (0,
        verticesPositions[0].x, verticesPositions[0].y, verticesPositions[0].z);

      lineAttributes.position.setXYZ (1,
        verticesPositions[1].x, verticesPositions[1].y, verticesPositions[1].z);

      lineAttributes.position.needsUpdate = true;
    }
    // glyph does not stick to anything OR we have received exact position
    else if (!newPositionBothNotInitialized) // at least one vertex was specified
    {
      // first vertex specified - change it in the geometry
      if (newPositionFirstVertexInitialized)
      {
          lineAttributes.position.setXYZ (0,
            newPositionFirstVertex.x, newPositionFirstVertex.y, newPositionFirstVertex.z);
      }

      // second vertex specified - change it in the geometry
      if (newPositionSecondVertexInitialized)
      {
          lineAttributes.position.setXYZ (1,
            newPositionSecondVertex.x, newPositionSecondVertex.y, newPositionSecondVertex.z);
      }

      lineAttributes.position.needsUpdate = true;
    }

    // IMPORTANT!!! Necessary for frustum culling to function properly.
    // Otherwise, the Three.js would cull out the line sometimes (wrongly).
    this.glyphMesh.geometry.computeBoundingSphere();
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  _computeAndSetScale()
  {
    // do nothing, we dont want to scale line segments, furthermore,
    // they are 1px every time because of ANGLE limitation..
    // (see https://bugs.chromium.org/p/angleproject/issues/detail?id=119 for
    // more info about the line width issue)
  }
}

////////////////////////////////////////////////////////////////////////////////
// --- STATIC PROPERTIES ---
////////////////////////////////////////////////////////////////////////////////

////////////////////////////////////////////////////////////////////////////////
// OPTIONS
////////////////////////////////////////////////////////////////////////////////

LineSegmentGlyph.Options =
  {
    /**
     * These default options ARE actually used.
     */
    DefaultLineSegmentGlyphOptions:
      {
        glyphType: LineSegmentGlyph,

        glyphMesh: Line,

        glyphGeometry: VisualizationAppearance.Geometries.createLineSegmentGeometry (new Vector3(0,0,0), new Vector3(5,5,5)),
        glyphMaterial: VisualizationAppearance.Materials.LINE_SEGMENT_RED_MATERIAL,
        glyphHoverMaterial: VisualizationAppearance.Materials.GREEN_BASIC_MATERIAL,

        glyphScaleMode: Enums.Glyph.GlyphScaleModes.KEEP_SAME_SIZE,
      },

    /**
     * Options for experimental graph edges - used when the edge is occluded
     * by the pointcloud.
     */
    ExpLineSegmentGlyphOptions:
      {
        glyphType: LineSegmentGlyph,

        glyphMesh: Line,

        glyphGeometry: VisualizationAppearance.Geometries.createLineSegmentGeometry (new Vector3(0,0,0), new Vector3(5,5,5)),
        glyphMaterial: VisualizationAppearance.Materials.EXP_LINE_SEGMENT_RED_MATERIAL,
        glyphHoverMaterial: VisualizationAppearance.Materials.GREEN_BASIC_MATERIAL,

        glyphScaleMode: Enums.Glyph.GlyphScaleModes.KEEP_SAME_SIZE,
      },

    AngleLineSegmentGlyphOptions:
      {
        glyphType: LineSegmentGlyph,

        glyphMesh: Line,

        glyphGeometry: VisualizationAppearance.Geometries.createLineSegmentGeometry (new Vector3(0,0,0), new Vector3(5,5,5)),
        glyphMaterial: VisualizationAppearance.Materials.LINE_SEGMENT_GREEN_MATERIAL,
        glyphHoverMaterial: VisualizationAppearance.Materials.GREEN_BASIC_MATERIAL,

        glyphScaleMode: Enums.Glyph.GlyphScaleModes.KEEP_SAME_SIZE,
      },
  };

////////////////////////////////////////////////////////////////////////////////

export {LineSegmentGlyph};
