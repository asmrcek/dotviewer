import {
  CadMeshEnumTypes,
  CadMeshes,
  HIGHLIGHTED_CAD_STANDARD_MESH_RENDER_ORDER,
  HIGHLIGHTED_CAD_WIREFRAME_MESH_RENDER_ORDER
} from "./types";
import {
  BufferAttribute,
  BufferGeometry, EdgesGeometry,
  Intersection, LineBasicMaterial, LineSegments, Material,
  Mesh, MeshLambertMaterial,
  TypedArray
} from "three";
import {CadMeshInfo} from "../types";
import {Uuid} from "../../../../../../app/src/types/types";
import {getCadMaterialLayerName} from "../materials/cadMaterialUtils";
import {CadMaterialEnumTypes} from "../materials/types";

////////////////////////////////////////////////////////////////////////////////

const reconstructedOriginalMeshesMap: {[cadMeshUuid: string]: CadMeshes} = {};

class CadMeshWrapper
{
  private _originalOrMergedCadMesh: CadMeshes;

  //private _cadMeshUuid: Uuid;

  private _cadMeshInfo: CadMeshInfo;

  private _cadMeshRaycastInfo: Intersection;

  constructor (
    {

      // TODO remove the info? it's not used...
      // always
      cadMeshRaycastInfo,
      //cadMeshUuid,
      originalOrMergedCadMesh,

      cadMeshInfo,


      //cadMesh,

      // merged mesh
      //mergedMesh,
    }: {
      // always
      cadMeshRaycastInfo: Intersection,
      //cadMeshUuid: Uuid,
      originalOrMergedCadMesh: CadMeshes,

      cadMeshInfo: CadMeshInfo,

      // non-merged or merged mesh
      //cadMesh: CadMeshes,
    })
  {
    this._cadMeshRaycastInfo = cadMeshRaycastInfo;
    //this._cadMeshUuid = cadMeshUuid;
    this._originalOrMergedCadMesh = originalOrMergedCadMesh;

    this._cadMeshInfo = cadMeshInfo;
  }

  getCadMesh ()
  {
    if (this._originalOrMergedCadMesh.userData.isMergedCadMesh)
    {
      const originalCadMeshUuid = this._cadMeshInfo.uuid;

      if (reconstructedOriginalMeshesMap[originalCadMeshUuid])
      {
        return reconstructedOriginalMeshesMap[originalCadMeshUuid];
      }
      else
      {
        const meshType = this._cadMeshInfo.cadEnumType;

        let cntVerticesPerRenderingPrimitive: number;

        switch (meshType)
        {
          case CadMeshEnumTypes.CadStandardMesh:
          {
            // triangle
            cntVerticesPerRenderingPrimitive = 3;
          }
            break;

          case CadMeshEnumTypes.CadWireframeMesh:
          {
            // line
            cntVerticesPerRenderingPrimitive = 2;
          }
            break;

          default:
          {
            throw new Error("Unknown CAD mesh type.");
          }
            break;
        }

        const mergedMesh = this._originalOrMergedCadMesh;

        const faceIndicesToCadMeshUuid = mergedMesh.userData.faceIndicesInMergedMeshToOriginalCadMeshUuid;

        // note: this is NOT the same code as in .findOriginalMeshUuid(), here we're searching for STARTING faceIndex
        const faceIndexRecordIdx = Object.values (faceIndicesToCadMeshUuid)
                                  //.find (([curFaceIndex, curOriginalCadMeshUuid]) =>
                                            .findIndex ((curOriginalCadMeshUuid: Uuid) =>
                                  {
                                    return (curOriginalCadMeshUuid === originalCadMeshUuid);
                                  });

        const startingFaceIndex = Number (Object.keys(faceIndicesToCadMeshUuid)[faceIndexRecordIdx]);

        //console.log("Original mesh uuid: ", originalCadMeshUuid, " | faceIndex: ", faceIndex, " | _cadMeshInfo", this._cadMeshInfo);

        const reconstructedMeshGeometry = new BufferGeometry();

        Object.entries (mergedMesh.geometry.attributes)
              .forEach (([curAttributeName, curAttributeObject]) =>
              {
                const cntVertices = this._cadMeshInfo.cntVertices;

                // FIXME update comment, 3 replaced by cntVerticesPerRenderingPrimitive
                // the multiplication by 3 is important - each face (triangle) has 3 vertices
                const attributeDataStartIdx = startingFaceIndex * cntVerticesPerRenderingPrimitive * curAttributeObject.itemSize;
                const attributeDataEndIdx = attributeDataStartIdx + cntVertices * curAttributeObject.itemSize;

                const attributeValues = (curAttributeObject.array as TypedArray).subarray (attributeDataStartIdx, attributeDataEndIdx);
                const reconstructedAttribute = new BufferAttribute(attributeValues, curAttributeObject.itemSize, curAttributeObject.normalized);

                reconstructedMeshGeometry.addAttribute(curAttributeName, reconstructedAttribute);
              });

        let materialForReconstructedMesh;
        let reconstructedMesh;

        switch (meshType)
        {
          case CadMeshEnumTypes.CadStandardMesh:
          {
            // FIXME use factory methods of cad standard mesh
            materialForReconstructedMesh = new MeshLambertMaterial({color: 0xff00ff});
            // FIXME create (or clone?) appropriate material, this is just dummy
            reconstructedMesh = new Mesh (reconstructedMeshGeometry, materialForReconstructedMesh);

            reconstructedMesh.renderOrder = HIGHLIGHTED_CAD_STANDARD_MESH_RENDER_ORDER;
          }
            break;

          case CadMeshEnumTypes.CadWireframeMesh:
          {
            // FIXME use factory methods of cad wireframe mesh
            materialForReconstructedMesh = new LineBasicMaterial({color: 0x00ff00});
            // FIXME create (or clone?) appropriate material, this is just dummy
            reconstructedMesh = new LineSegments (reconstructedMeshGeometry, materialForReconstructedMesh);

            reconstructedMesh.renderOrder = HIGHLIGHTED_CAD_WIREFRAME_MESH_RENDER_ORDER;
          }
            break;
        }


        // TODO assign original uuid to reconstructed mesh, or not?
        reconstructedMesh.uuid = originalCadMeshUuid;

        reconstructedOriginalMeshesMap[originalCadMeshUuid] = reconstructedMesh;

        return reconstructedMesh;
      }
    }
    else
    {
      const originalMesh = this._originalOrMergedCadMesh;

      return originalMesh;
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {CadMeshWrapper};
