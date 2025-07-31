import {BufferGeometry, Group, Object3D} from "three";
import {CadMeshes} from "../meshes/types";
import {convlog} from "../../../other/logging/converterLogging";
import {SceneGraphNode} from "../../../../../../app/src/types/types";
import {FbxTree} from "../lib/fbx-loader/types";
import {CadModel} from "../cad_model/CadModel";

////////////////////////////////////////////////////////////////////////////////
// THREE.JS
////////////////////////////////////////////////////////////////////////////////

export function traverseWithPossibleTermination (
  {
    threeObject,
    callback,
  }:
{
  threeObject: Object3D,
  callback: (Object3D, ...args: any) => boolean,
})
{
  const result = callback (threeObject);

  if (!result)
  {
    return;
  }

  const children = threeObject.children;

  for (let i = 0, l = children.length; i < l; i ++)
  {
    traverseWithPossibleTermination ({
      threeObject: children[i],
      callback: callback,
    });
  }
}

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

/**
 * Checks if the given argument is a number.
 *
 * @see https://stackoverflow.com/questions/9716468/pure-javascript-a-function-like-jquerys-isnumeric
 */
export function isNumber (n: string | number)
{
  return ( !isNaN (parseFloat (n as string)) && isFinite (n as number) );
}

/**
 * Checks if the given argument is an integer number.
 */
export function isIntegerNumber (n: string | number): boolean
{
  return (isNumber(n) && Number.isInteger(parseFloat(n as string)));
}

/**
 * Checks if the given arguments is an integer number between 0 and 255, i.e.
 * whether it can represent RGB channel value.
 */
export function representsRgbColorChannel (n: string | number)
{
  return (isIntegerNumber(n) && (n >= 0) && (n <= 255));
}

/**
 * [DEV] Extracts part of the file into a string. The extracted part spans
 * from the given line index ceratin count of lines "up" and "down".
 *
 * Example:
 *
 * fileLines =
 * [
 * "line0",
 * "line1",
 * "line2",
 * "line3",
 * "line4",
 * "line5",
 * "line6",
 * "line7",
 * ]
 *
 * markLineIdx = 4
 * cntLinesToIncludeUpAndDown = 2
 *
 * --> function will return the following string:
 *
 * "2:line2
 * 3:line3
 * 4:line4<----------
 * 5:line5
 * 6:line6
 * "
 *
 * Each extracted line has a line number plus colon prepended. The arrow denotes
 * where the markLineIdx is.
 *
 * @param fileLines                   string array where each element corresponds to a line from the file
 * @param markLineIdx                 "center" line of the extracted part
 * @param cntLinesToIncludeUpAndDown  number of lines "up" and "down" from the center line that will be included in the extracted part
 * @returns                           part of the file as string, which spans file lines from (markLineIdx-cntLinesToIncludeUpAndDown) to (markLineIdx+cntLinesToIncludeUpAndDown)
 */
export function extractPartOfSplittedFile (fileLines: string[], markLineIdx: number, cntLinesToIncludeUpAndDown: number)
{
  // safety check
  if (!fileLines || (fileLines.length === 0))
  {
    convlog.warn("Cannot extract part of splitted file - didn't receive file lines as array of strings (received invalid or empty array).");

    return;
  }

  let extractedPart = "";

  for (let i = markLineIdx - 1; i >= markLineIdx - cntLinesToIncludeUpAndDown; i--)
  {
    // safety check against going before the start of the file
    if (i < 0)
    {
      break;
    }

    extractedPart = `${i}:${fileLines[i]}` + "\n" + extractedPart;
  }

  extractedPart += `${markLineIdx}:${fileLines[markLineIdx]}<----------` + "\n";

  for (let i = markLineIdx + 1; i <= markLineIdx + cntLinesToIncludeUpAndDown; i++)
  {
    // safety check against going beyond the end of the file
    if (i >= fileLines.length)
    {
      break;
    }

    extractedPart += `${i}:${fileLines[i]}` + "\n";
  }

  return extractedPart;
}

////////////////////////////////////////////////////////////////////////////////
// SCENE GRAPH
////////////////////////////////////////////////////////////////////////////////

/**
 * Removes given CAD meshes from their parents.
 *
 * @param meshes    single mesh or array of meshes to remove
 */
export function disconnectCadMeshesFromParent (meshes: CadMeshes | CadMeshes[])
{
  if (!Array.isArray(meshes))
  {
    meshes = [meshes];
  }

  // safety check
  if (meshes.length === 0)
  {
    convlog.warn("Passed empty array into function which disconnects CAD meshes from their parents in scene graph. Thus, no meshes will be disconnected.");

    return;
  }

  meshes.forEach (mesh =>
  {
    const meshParent = mesh.parent;

    if (meshParent)
    {
      meshParent.remove (mesh);
    }
  });
}

/**
 * Removes all empty Group/Object3D nodes from the scene graph of CAD model.
 *
 * @returns list of all removed nodes
 */
export function removeEmptyNodesFromCadModel (cadModel: CadModel)
{
  ///////////////////////////////////////////////////
  // HELPERS + MAIN FUNC
  ///////////////////////////////////////////////////

  /**
   * @returns TRUE if object is Group/Object3D with no children
   */
  const isEmptyLeafNode = (obj: Object3D) =>
  {
    // only Group and Object3D
    if ((obj.constructor === Group) || (obj.constructor === Object3D))
    {
      return (obj.children.length === 0);
    }
  };

  const removedLeafNodes: Object3D[] = [];

  /**
   * Recursive function that removes all empty Group/Object3D nodes from the
   * scene graph of CAD model, starting from bottom to top.
   *
   * @param possiblyLeafNodes   list of three.js objects that MAY be empty leafs
   */
  const removeEmptyLeafNodesRecursivelyFromBottomToTop = (possiblyLeafNodes?: Object3D[]) =>
  {
    // the first phase (invocation) of the function: gathering empty leaf nodes
    if (!possiblyLeafNodes)
    {
      const emptyLeafNodes: Object3D[] = [];

      cadModel.traverse (obj =>
      {
        if (isEmptyLeafNode (obj))
        {
          emptyLeafNodes.push (obj);
        }
      });

      // Now we can run the recursive part (second phase) of the function.
      // Note that by definition, a "new" empty leafs may appear ONLY on
      // the path from a leaf node (from emptyLeafNodes) to the root (highest)
      // ancestor (CAD model itself). In other words, only ancestors of leaf
      // nodes that we just gathered may became also leafs and be removed.
      return removeEmptyLeafNodesRecursivelyFromBottomToTop (emptyLeafNodes);
    }
    // the second phase: removing empty leaf nodes one by one from bottom to top
    else
    {
      // termination condition
      if (possiblyLeafNodes.length === 0)
      {
        return;
      }

      const nextPossiblyLeafNodes: Object3D[] = [];

      possiblyLeafNodes.forEach ((maybeLeaf: Object3D) =>
      {
        // Is it actually an empty leaf Group/Object3D node?
        if (isEmptyLeafNode(maybeLeaf))
        {
          const leaf = maybeLeaf;

          // Remove leaf node from its parent and add the parent to list of next
          // possible leafs. The parent may not be actually Group/Object3D and
          // it may have several children, but that doesn't matter since if
          // that's the case, it will be correctly filtered by the condition
          // above.
          if (leaf.parent)
          {
            nextPossiblyLeafNodes.push (leaf.parent);

            leaf.parent.remove (leaf);

            removedLeafNodes.push (leaf);
          }
        }
      });

      removeEmptyLeafNodesRecursivelyFromBottomToTop (nextPossiblyLeafNodes);
    }
  };

  ///////////////////////////////////////////////////
  // INIT
  ///////////////////////////////////////////////////

  removeEmptyLeafNodesRecursivelyFromBottomToTop();

  ///////////////////////////////////////////////////

  return removedLeafNodes;
}

////////////////////////////////////////////////////////////////////////////////
// SAFETY CHEKS - MATERIALS, GEOMETRY
////////////////////////////////////////////////////////////////////////////////

/**
 * Checks if all given meshes use the same material.
 *
 * @param   meshes    single mesh or array of meshes to check
 * @returns           TRUE if all meshes use only one material, and that material is same for all meshes
 */
export function checkAllCadMeshesHaveSingleSameMaterial (meshes: CadMeshes | CadMeshes[])
{
  if (!Array.isArray (meshes))
  {
    meshes = [meshes];
  }

  // safety check
  if (meshes.length === 0)
  {
    convlog.warn("Passed empty array into function which checks that all CAD meshes have a single material.");

    return true;
  }

  // since all meshes should have same, single material, we can take e.g.
  // the material of the first mesh as a "reference" one - materials of all
  // other meshes must be same
  const referenceMaterial = meshes[0].material;

  return meshes.every (mesh =>
  {
    return (!Array.isArray (referenceMaterial) && (mesh.material === referenceMaterial));
  });
}

/**
 * Checks if all given meshes have three.js' BufferGeometry as their geometry.
 *
 * @param   meshes    single mesh or array of meshes to check
 * @returns           TRUE if all meshes have .geometry of BufferGeometry type
 */
export function checkAllCadMeshesHaveBufferGeometry (meshes: CadMeshes | CadMeshes[])
{
  if (!Array.isArray (meshes))
  {
    meshes = [meshes];
  }

  // safety check
  if (meshes.length === 0)
  {
    convlog.warn("Passed empty array into function which checks that all CAD meshes have a BufferGeometry.");

    return true;
  }

  return meshes.every (mesh => (mesh.geometry as any) instanceof BufferGeometry);
}

/**
 * Finds and prints all "places" where ref (a number ID) appears in the FBX tree.
 * This is a function that may be used purely in development for investigation
 * purposes. It's not used in production.
 */
export function findPlacesWhereRefIdAppearsInFbxTree (fbxTree: FbxTree, refId: number)
{
  const refs = [];

  function traverse (obj, prop, pathSoFar)
  {
    if (obj[prop] instanceof Object)
    {
      Object.keys (obj[prop]).forEach (key =>
      {
        traverse (obj[prop], key, `${pathSoFar}.${key}`);
      });
    }
    else
    {
      if (obj[prop] == refId)
      {
        refs.push (
          {
            obj: obj,
            prop: prop,
            value: obj[prop],
            pathSoFar: pathSoFar,
          });
      }
    }
  }

  Object.keys (fbxTree).forEach (key =>
  {
    traverse (fbxTree, key, `root.${key}`);
  });

  console.log(`Refs for '${refId}': `, refs);
}