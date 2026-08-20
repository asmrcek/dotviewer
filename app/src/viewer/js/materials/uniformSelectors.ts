import {EdlAndSplatPassMaterial} from "./EdlAndSplatPassMaterial";
import {IUniform, Uniform} from "three";
import {PointCloudMaterial} from "./PointCloudMaterial";

////////////////////////////////////////////////////////////////////////////////

export const spacingUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uSpacing;
export const octreeSizeUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uOctreeSize;

export const screenWidthUniformSelector = (pointCloudMaterial: PointCloudMaterial | EdlAndSplatPassMaterial) => pointCloudMaterial.uniforms.uScreenWidth as Uniform;
export const screenHeightUniformSelector = (pointCloudMaterial: PointCloudMaterial | EdlAndSplatPassMaterial) => pointCloudMaterial.uniforms.uScreenHeight as Uniform;

export const fovUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uFov;
export const nearUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uNear;
export const nearOrthoCameraNotClippedUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uNearOrthoCameraNotClipped;
export const farUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uFar;

export const opacityUniformSelector = (pointCloudMaterial: PointCloudMaterial | EdlAndSplatPassMaterial) => pointCloudMaterial.uniforms.uOpacity as Uniform;
export const pointSizeUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uPointSize;
export const minPointSizeUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uMinPointSize;
export const maxPointSizeUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uMaxPointSize;

export const limitboxCountUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uLimitboxCount;
export const limitboxMatricesUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uLimitboxMatrices;

export const pickingPassUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uPickingPass;

export const splatColorPassUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uSplatColorPass;
export const depthMapSplatUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uDepthMapSplat;

export const visibleNodesTextureUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uVisibleNodesTexture;

export const visualizationPaletteTextureUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uVisualizationPaletteTexture;
export const classificationPaletteTextureUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uClassificationPaletteTexture;

export const useSinglePointColorUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uUseSinglePointColor;
export const singlePointColorUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uSinglePointColor;

export const colorCorrectionGammaUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uColorCorrectionGamma;
export const colorCorrectionContrastUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uColorCorrectionContrast;
export const colorCorrectionBrightnessUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uColorCorrectionBrightness;

export const useOrthographicCameraUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.useOrthographicCamera;
export const orthoRangeUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.orthoRange;
export const dummyColorPassUniformSelector = (pointCloudMaterial) => pointCloudMaterial.uniforms.uDummyColorPass;

// EDL only
export const edlStrengthUniformSelector = (pointCloudMaterial: EdlAndSplatPassMaterial) => pointCloudMaterial.uniforms.uEdlStrength as Uniform;
export const edlRadiusUniformSelector = (pointCloudMaterial: EdlAndSplatPassMaterial) => pointCloudMaterial.uniforms.uEdlRadius as Uniform;
export const edlNeighborsUniformSelector = (pointCloudMaterial: EdlAndSplatPassMaterial) => pointCloudMaterial.uniforms.uEdlNeighbors as Uniform;
