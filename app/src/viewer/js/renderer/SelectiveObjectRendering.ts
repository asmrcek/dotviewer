import {BufferGeometry, Geometry, Group, Object3D, Scene} from "three";
import {SceneGraphNode} from "../../../types/types";
import {findSceneThatOwnsTheObject} from "../utils/MiscUtils";
import {isRenderableObject, RenderableObject} from "./types";

////////////////////////////////////////////////////////////////////////////////

/**
 * This file contains methods that allows us to have a scene graph
 * node (Object3D, Group, or any three.js object that is renderable such as
 * Mesh, Sprite, etc.) in multiple scenes and to choose in which scene it will
 * be rendered and in which not.
 * We call this concept a "selective object rendering". This is useful mainly
 * for box volumes, since their scene graph is composed of many objects and
 * some of them we want to render in the main scene alongside point cloud (e.g.
 * box faces and wireframe lines), some of them we want to render normally in
 * drawn over scene (e.g. box handles).
 *
 * @see [documentation] rendering_optimizations.md
 */

////////////////////////////////////////////////////////////////////////////////

/**
 * Type for objects that support selective rendering. The only change is that
 * they have special property in their .userData.
 */
export type SelectivelyRenderedObject = Object3D &
  {
    userData:
      {
        selectiveRenderingInfo:
          {
            // it's better to store uuid instead of reference because if we ever
            // need to serialize the object, uuid (string) will be preserved,
            // whereas a reference would be lost
            sceneToRenderInUuid: Object3D["uuid"],
          },
      },
  };

export function isSelectivelyRenderedObject (obj: Object3D): obj is SelectivelyRenderedObject
{
  return (obj.userData && obj.userData.selectiveRenderingInfo && obj.userData.selectiveRenderingInfo.sceneToRenderInUuid);
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Makes it so that given object will become "selectively rendered", which means
 * that it may exist in different scenes, but it will be rendered only in one
 * scene. This may be useful for cases where we need to render children of
 * some scene node in different scenes, which is natively not possible.
 *
 * @param   obj               object that will exist in multiple scenes and will be selectively rendered in one of them
 * @param   sceneToRenderIn   scene where the object shall be rendered
 */
export function makeObjectSelectivelyRendered (obj: SceneGraphNode | RenderableObject, sceneToRenderIn: Scene)
{
  if (isRenderableObject (obj))
  {
    (obj as Object3D as SelectivelyRenderedObject).userData.selectiveRenderingInfo =
      {
        sceneToRenderInUuid: sceneToRenderIn.uuid,
      };

    return obj;
  }
  else
  {
    // if we get instance of SceneGraphNode, continue into their children
    if ((obj.constructor === Object3D) || (obj.constructor === Group) || (obj.constructor === Scene))
    {
      obj.children.forEach (child => makeObjectSelectivelyRendered (child, sceneToRenderIn));

      return obj;
    }
    // otherwise, we received a non-renderable object and that's a mistake - we
    // cannot make such object selectively rendered
    else
    {
      console.warn (`Object isn't renderable. Object: `, obj);

      return null;
    }
  }
}

/**
 * Similar to Object3D.add(), but this method doesn't change parent of added
 * child, which is very important for selective rendering to work.
 *
 * @see Object3D#add
 */
export function addChildButKeepItsParent (parentNodeInAnotherSceneGraph: SceneGraphNode, childThatWillKeepItsParent: Object3D | Group)
{
  if (childThatWillKeepItsParent.parent === parentNodeInAnotherSceneGraph)
  {
    console.warn(`The object is already a parent of the child. This is probably a mistake, since this method shouldn't be called on objects from the same scene graph.`);
    return;
  }

  parentNodeInAnotherSceneGraph.children.push (childThatWillKeepItsParent);
}

/**
 * "Patches" scene so that it can handle selective rendering of objects, i.e.
 * rendering of scene graph nodes that exist in multiple scenes. In practice,
 * we call this on drawn-over scene.
 *
 * Note:
 * The current system assumes that an object may be present in multiple scenes,
 * but it will be rendered at only one of them.
 */
export function addSupportForSelectiveObjectRendering (scene: Scene)
{
  ////////////////////////////////
  // SAFETY CHECKS
  ////////////////////////////////

  // Prevent multiple applications of the function on the same scene
  if (scene.userData.scenePatchedToSupportRenderingOfSceneGraphNodesInMultipleScenes)
  {
    throw new Error (`The scene has already been patched to support rendering of scene graph nodes in multiple scenes.`);
  }

  scene.userData.scenePatchedToSupportRenderingOfSceneGraphNodesInMultipleScenes = true;

  ////////////////////////////////
  // ADDING SUPPORT
  ////////////////////////////////

  const objectsRenderingInfo = new Map<SelectivelyRenderedObject,
    {
      objDrawRange:
        {
          start: number,
          count: number,
        },

      objBufferGeometry: BufferGeometry,
    }> ();

  // if the scene already had some .onBeforeRender() callback attached, remember it
  // (we will execute it in our callback as the first thing)
  const onBeforeRenderOriginal = scene.onBeforeRender;

  scene.onBeforeRender = (renderer, scene, camera, geometry, material, group) =>
  {
    if (onBeforeRenderOriginal)
    {
      onBeforeRenderOriginal (renderer, scene, camera, geometry, material, group);
    }

    // Traverse only visible objects - when object is hidden, the surely it
    // and all its descendants won't be rendered, so we don't need to hide it.
    // The function actually doesn't make objects visible, but rather makes
    // them hidden if they weren't selected for rendering in the scene.
    scene.traverseVisible (function hideSelectivelyRenderedObjectUsingDrawRange (obj)
    {
      if (!isSelectivelyRenderedObject (obj) || !isRenderableObject (obj))
      {
        return;
      }

      if (obj.userData.selectiveRenderingInfo.sceneToRenderInUuid === scene.uuid)
      {
        // the current scene is the scene where object should be rendered,
        // so we can terminate - we don't want to hide it
        return;
      }

      let objGeometry: BufferGeometry;

      // If the object has classic geometry, we need to pull underlying
      // BufferGeometry from the object (all three.js objects always use
      // BufferGeometry for rendering and thus have it available, regardless
      // of the fact whether we use Geometry or BufferGeometry within the
      // object).
      // @ts-ignore typyings for three.js are incomplete, Sprite does contain .geometry!
      if (obj.geometry instanceof Geometry)
      {
        // @ts-ignore _bufferGeometry is not documented
        if (!obj.geometry._bufferGeometry)
        {
          // Note: It can happen that _bufferGeometry isn't available yet. It's
          // because three.js probably didn't have chance yet to create BufferGeometry
          // from the Geometry. It will probably do it in the next frame / frames.
          // Still, this is unpleasant, so it's better if all objects in the
          // app have BufferGeometry and NOT Geometry.

          console.error (`Cannot set draw range for object - it has Geometry type, but underlying BufferGeometry cannot be found within the Geometry.
          Three.js probably hasn't yet created BufferGeometry from the Geometry, it will probably do it in next frame/s and it should be probably ok,
           but who knows. Recommendation: Don't create objects with Geometry, create them with BufferGeometry.`, obj);

          return;
        }

        // @ts-ignore
        objGeometry = obj.geometry._bufferGeometry;
      }
      // object has BufferGeometry, everything ok
      else
      {
        // @ts-ignore
        objGeometry = obj.geometry;
      }

      // remember the original draw range and buffer geometry corresponding
      // to the mesh
      objectsRenderingInfo.set (obj,
        {
          objDrawRange:
            {
              // Note: Grabbing current drawRange doesn't work, because
              // three.js (probably) caches geometries or their info or
              // something during/between frames,
              // and soon, the current drawRange will not be the original one
              // (restored in .onAfterRender()) ), but the "zeroed" one
              // set in this function. It's unexpected and I don't know what
              // causes it. As a fix, we don't save the current start and count,
              // we just hardcode 0 and Infinity. It's not pretty, but since
              // draw range is, as far as I know, never changed from 0 Infinity,
              // we can do this quite safely.

              // start: objGeometry.drawRange.start,
              // count: objGeometry.drawRange.count,

              start: 0,
              count: Infinity,
            },

          objBufferGeometry: objGeometry,
        });

      // this "trick" will cause object not to render, but unlike setting
      // .visible = false, children of the object will be rendered, which is
      // what we want
      objGeometry.setDrawRange (0, 0);
    });

  };

  const onAfterRenderOriginal = scene.onAfterRender;

  scene.onAfterRender = (renderer, scene, camera, geometry, material, group) =>
  {
    if (onAfterRenderOriginal)
    {
      onAfterRenderOriginal (renderer, scene, camera, geometry, material, group);
    }

    // restore original draw ranges of all affected objects
    for (const renderingInfo of objectsRenderingInfo.values ())
    {
      renderingInfo.objBufferGeometry.setDrawRange (renderingInfo.objDrawRange.start, renderingInfo.objDrawRange.count);
    }

    // the map is relevant only for one render, we can (must!) wipe it out now
    objectsRenderingInfo.clear ();
  };
}

////////////////////////////////////////////////////////////////////////////////
// CONVENIENCE FUNCTIONS
////////////////////////////////////////////////////////////////////////////////

/**
 * Convenience function for making some objects from given object node to be
 * rendered only in main scene. We'll explain by example:
 *
 * Consider limitbox - we want its wireframe lines and box faces to be visible
 * only in main scene, and the rest of limitbox only in drawn over scene. So,
 * we will pass the following arguments:
 *
 * nodeWithObjectsInSceneDrawnOver = the whole limitbox node (.box)
 * sceneDrawnOver = drawn over scene
 * sceneMain = main scene with point cloud
 * objectsFromSceneGraphThatShouldRenderOnlyInSceneMain = [wireframe lines object (._wireframe), box faces (._boxMesh)]
 *
 * IMPORTANT:
 * We assume that nodeWithObjectsInSceneDrawnOver currently lives in
 * the sceneDrawnOver.
 *
 * IMPORTANT 2:
 * The nodeWithObjectsInSceneDrawnOver should ideally be direct child of the
 * drawn over scene, so it has identity world transformation matrix. If it
 * wasn't the case and node has a parent with non-identity transformation,
 * the rendering of node in main scene will be probably fucked up -
 * the scene graph would be rendered at incorrect position, because we attach
 * the node directly under the main scene, thus missing the parent with non-identity
 * transformation, thus fucking all up.
 *
 * @param nodeWithObjectsInSceneDrawnOver                       renderable object or scene graph node whose descendants form a scene graph of objects that interest us; all objects in the scene graph will be rendered ONLY in drawn over scene, except for those defined in objectsFromSceneGraphThatShouldRenderOnlyInSceneMain
 * @param sceneDrawnOver
 * @param sceneMain
 * @param objectsFromSceneGraphThatShouldRenderOnlyInSceneMain  object that will be rendered ONLY in sceneMain
 */
export function configureForSelectiveRenderingInMainAndDrawnOverScene (
  {
    nodeWithObjectsInSceneDrawnOver,
    sceneDrawnOver,
    sceneMain,
    objectsFromSceneGraphThatShouldRenderOnlyInSceneMain,
  }:
    {
      nodeWithObjectsInSceneDrawnOver: Group | Object3D | RenderableObject,
      sceneDrawnOver: Scene,
      sceneMain: Scene,
      objectsFromSceneGraphThatShouldRenderOnlyInSceneMain: Array<Group | Object3D | RenderableObject>,
    })
{
  ////////////////////////////////////////
  // SAFETY CHECK
  ////////////////////////////////////////

  // It's important to verify that node with objects lives in drawn over scene.
  // If it would live in main scene, it would be a problem since we will add
  // the node to main scene at the end.
  if (findSceneThatOwnsTheObject(nodeWithObjectsInSceneDrawnOver) !== sceneDrawnOver)
  {
    throw new Error("Node with objects should live in drawn over scene, but it doesn't.");
  }

  ////////////////////////////////////////
  // CONFIGURING
  ////////////////////////////////////////

  const isNodeWithObjectsRenderable = isRenderableObject (nodeWithObjectsInSceneDrawnOver);

  // First, we mark ALL objects in the whole scene graph of the node
  // as selectively rendered, and make them render in drawn over scene.
  // This will incorrectly set
  // that objectsFromSceneGraphThatShouldRenderOnlyInSceneMain should be
  // rendered in drawn over scene, but that's not a problem, we'll fix that
  // right away.
  nodeWithObjectsInSceneDrawnOver.traverse (child =>
  {
    makeObjectSelectivelyRendered (child, sceneDrawnOver);
  });

  // if the node with objects was renderable object, mark it too
  if (isNodeWithObjectsRenderable)
  {
    makeObjectSelectivelyRendered (nodeWithObjectsInSceneDrawnOver, sceneDrawnOver);
  }

  // Re-mark those objects that should be rendered only in main scene, so they're
  // really rendered only in main scene (this fixes incorrections from the
  // traversal above).
  objectsFromSceneGraphThatShouldRenderOnlyInSceneMain.forEach (obj =>
  {
    makeObjectSelectivelyRendered (obj, sceneMain);
  });

  // if the node with objects was renderable object and it was marked as to
  // be rendered in the main scene, re-mark it
  if (isNodeWithObjectsRenderable && objectsFromSceneGraphThatShouldRenderOnlyInSceneMain.includes (nodeWithObjectsInSceneDrawnOver))
  {
    makeObjectSelectivelyRendered (nodeWithObjectsInSceneDrawnOver, sceneMain);
  }

  // finally, add the node with objects to the main scene
  addChildButKeepItsParent (sceneMain, nodeWithObjectsInSceneDrawnOver);
}

////////////////////////////////////////////////////////////////////////////////
