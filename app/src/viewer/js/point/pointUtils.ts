import {PointAttribute} from "./PointAttributesDefinitions";
import {ThreeJsBufferInfos, ThreeJsBufferNames} from "./ThreeJsBufferInfo";
import {Store} from "redux";
import {AppState} from "../../../store/state/definition/AppState";
import {
  pointColorTypeSelector,
  visualizationSettingsSelector
} from "../../../store/selectors";
import {PointColorType} from "../../../types/enums";
import {
  threeJsBufferNamesToColoringWeightSelectorMap,
  threeJsBufferNamesToFilteringActiveSelectorMap
} from "./PointAttributesInfo";

////////////////////////////////////////////////////////////////////////////////
// POINT ATTRIBUTES VISUALIZATION AND FILTERING CHECKING
////////////////////////////////////////////////////////////////////////////////

/**
 * Use this function to find out whether a given point attribute is currently
 * visualized or not (you can, of course, inspect the corresponding part of
 * the store manually, but there are some "special" cases that this function
 * handles, so I don't recommend it). It's also possible to pass three.js buffer
 * name of an attribute instead of point attribute.
 *
 * @see [documentation] point_attribute_visualization.md
 * @returns TRUE if the given point attribute shall be visualized, FALSE if not
 */
export function isPointAttributeVisualized (pointAttributeOrBufferName: PointAttribute | ThreeJsBufferNames, store: Store)
{
  ///////////////////////////////////////////////
  // SAFETY CHECKS AND TYPE NARROWING
  ///////////////////////////////////////////////

  if (!pointAttributeOrBufferName)
  {
    return false;
  }

  let bufferNameOfAttribute: ThreeJsBufferNames;

  if (typeof pointAttributeOrBufferName === "string")
  {
    bufferNameOfAttribute = pointAttributeOrBufferName as ThreeJsBufferNames;
  }
  else
  {
    bufferNameOfAttribute = (pointAttributeOrBufferName as PointAttribute).attributeDefinition.bufferToUse.threeJsBufferName;
  }

  ///////////////////////////////////////////////
  // DETECTION
  ///////////////////////////////////////////////

  // position is always "visualized"
  if (bufferNameOfAttribute === ThreeJsBufferInfos.position.threeJsBufferName)
  {
    return true;
  }

  const state: AppState = store.getState ();

  const activePointColorType = pointColorTypeSelector (state);

  // non-composite color mode (can practically happen only during development,
  // since in production, we always have composite color type active
  if (activePointColorType !== PointColorType.COMPOSITE)
  {
    switch (bufferNameOfAttribute)
    {
      case ThreeJsBufferInfos.color.threeJsBufferName:
      {
        if (activePointColorType === PointColorType.COLOR)
        {
          return true;
        }
      }
        break;

      case ThreeJsBufferInfos.pointIndex.threeJsBufferName:
      {
        if (activePointColorType === PointColorType.POINT_INDEX)
        {
          return true;
        }
      }
        break;

      case ThreeJsBufferInfos.normal.threeJsBufferName:
      {
        if (activePointColorType === PointColorType.NORMAL)
        {
          return true;
        }
      }
        break;

      case ThreeJsBufferInfos.intensity.threeJsBufferName:
      {
        if (activePointColorType === PointColorType.INTENSITY)
        {
          return true;
        }
      }
        break;

      case ThreeJsBufferInfos.returnNumber.threeJsBufferName:
      {
        if (activePointColorType === PointColorType.RETURN_NUMBER)
        {
          return true;
        }
      }
        break;

      case ThreeJsBufferInfos.classification.threeJsBufferName:
      {
        if (activePointColorType === PointColorType.CLASSIFICATION)
        {
          return true;
        }
      }
        break;

      case ThreeJsBufferInfos.pointSourceId.threeJsBufferName:
      {
        if (activePointColorType === PointColorType.POINT_SOURCE_ID)
        {
          return true;
        }
      }
        break;

      default:
      {
        console.warn (`Attribute with buffer name "${bufferNameOfAttribute}" not recognized. Considering as not visualized.`);
        return false;
      }
        break;
    }
  }
  // composite color mode
  else
  {
    if (threeJsBufferNamesToColoringWeightSelectorMap.has (bufferNameOfAttribute))
    {
      const visualizationSettings = visualizationSettingsSelector (state);
      if (!visualizationSettings[bufferNameOfAttribute])
      {
        // when there's no record in visualization settings for buffer name,
        // it means that the attribute isn't present in the entire point cloud
        // (it would be cleaner to do this check against PointAttributesInfo,
        // but whatever, this is easier)
        return false;
      }

      const coloringWeightSelectorForAttribute = threeJsBufferNamesToColoringWeightSelectorMap.get (bufferNameOfAttribute);
      const coloringWeight = coloringWeightSelectorForAttribute (state);

      // attribute is visualized if its coloring weight is bigger than 0
      return (coloringWeight > 0);
    }
    else
    {
      console.warn (`Attribute with buffer name "${bufferNameOfAttribute}" not recognized - cannot find mapping to coloring weight selector. Considering as not visualized.`);
      return false;
    }
  }
}

/**
 * @see [documentation] point_attribute_visualization.md
 * @returns TRUE if the given point attribute shall be filtered (i.e. some points may be discarded depending on their values), FALSE if not (i.e. no points will be discarded)
 */
export function isPointAttributeFiltered (pointAttributeOrBufferName: PointAttribute | ThreeJsBufferNames, store: Store)
{
  ///////////////////////////////////////////////
  // SAFETY CHECKS AND TYPE NARROWING
  ///////////////////////////////////////////////

  if (!pointAttributeOrBufferName)
  {
    return false;
  }

  let bufferNameOfAttribute: ThreeJsBufferNames;

  if (typeof pointAttributeOrBufferName === "string")
  {
    bufferNameOfAttribute = pointAttributeOrBufferName as ThreeJsBufferNames;
  }
  else
  {
    bufferNameOfAttribute = (pointAttributeOrBufferName as PointAttribute).attributeDefinition.bufferToUse.threeJsBufferName;
  }

  ///////////////////////////////////////////////
  // DETECTION
  ///////////////////////////////////////////////

  const state: AppState = store.getState ();

  if (threeJsBufferNamesToFilteringActiveSelectorMap.has (bufferNameOfAttribute))
  {
    const filteringActiveSelectorForAttribute = threeJsBufferNamesToFilteringActiveSelectorMap.get (bufferNameOfAttribute);
    const filteringActive = filteringActiveSelectorForAttribute (state);

    return filteringActive;
  }
  else
  {
    console.warn (`Attribute with buffer name "${bufferNameOfAttribute}" not recognized - cannot find mapping to filtering active selector. Considering as not filtered.`);
    return false;
  }
}

////////////////////////////////////////////////////////////////////////////////
