import {
  Vector2,
  Vector3,
  Vector4,
  Matrix3,
  Matrix4,
//} from "../../../../../node_modules/three/build/three.module.js";
} from "three";

import {Enums} from "../enums/Enums.js";
import {EnumInfos, ValueVariantTypes} from "../enums/EnumInfos.js";

//import {ShaderUtils} from "../utils/ShaderUtils.js";

// TODO fix import after merging into app

////////////////////////////////////////////////////////////////////////////////

function shaderDefineWithValue2 (shaderDefineKey, transformerFuncForDefine)
{
  return function transformerForDefine (defineValue)
  {
    return `${shaderDefineKey} ${defineValue}`;
  };
}

/**
 * Template for store that is used TODO
 */
class DepthPointCloudMaterialStoreTemplate
{
  /**
   * @returns {StoreDefinitionTemplate}
   */
  constructor ()
  {
    ///////////////////////////////

    const storeDefinition =
      {
        materialSettings:
          {
            useEDL:
              {
                info:
                  {
                    defaultValue: false,
                  },

                transformations: Boolean,
              },

            pointShape:
              {
                info:
                  {
                    defaultValue: Enums.MaterialSettings.pointShape.CIRCLE,
                  },

                transformations: Enums.MaterialSettings.pointShape,
              },

            pointColorType:
              {
                info:
                  {
                    defaultValue: Enums.MaterialSettings.pointColorType.DEPTH,
                  },

                transformations: Enums.MaterialSettings.pointColorType,
              },
          },
      };

    ////////////////////////////////////////////////////////////////////////////

    return storeDefinition;
  }
}

////////////////////////////////////////////////////////////////////////////////

export {DepthPointCloudMaterialStoreTemplate};
