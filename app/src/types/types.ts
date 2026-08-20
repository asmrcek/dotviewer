import {
  Color,
  Group,
  Matrix3,
  Matrix4,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector2,
  Vector3,
  Vector4
} from "three";
import {AppAudienceTypes} from "./enums";

////////////////////////////////////////////////////////////////////////////////
// TYPESCRIPT
////////////////////////////////////////////////////////////////////////////////

// for mixins
export type Constructor<T = {}> = new (...args: any[]) => T;

// for web workers
export type Transferable = ArrayBuffer | MessagePort | ImageBitmap;

// FIXME the Omit type is now in TypeScript natively (TS 3.5+)
// see: https://stackoverflow.com/questions/48215950/exclude-property-from-type, https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-8.html
export type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;

////////////////////////////////////////////////////////////////////////////////
// GENERAL
////////////////////////////////////////////////////////////////////////////////

export type TypedArrayConstructor = Int8ArrayConstructor | Uint8ArrayConstructor | Uint8ClampedArrayConstructor | Int16ArrayConstructor | Uint16ArrayConstructor | Int32ArrayConstructor | Uint32ArrayConstructor | Float32ArrayConstructor | Float64ArrayConstructor;

export type WorkerConstructor = new() => Worker;

export type Primitive =
  | boolean
  | number
  | string
  | symbol
  | null
  | undefined;

export type PlainJsObject =
  {
    [propertyName: string]: Primitive | Primitive[] | PlainJsObject;
  };

////////////////////////////////////////////////////////////////////////////////
//
////////////////////////////////////////////////////////////////////////////////

export type Positionable =
{
  position: Vector3,
}
export type SceneGraphNode = Object3D | Group | Scene;

export function isSceneGraphNode (obj: any): obj is SceneGraphNode
{
  return ((obj.constructor === Object3D) || (obj.constructor === Group) || (obj.constructor === Scene));
}

// FIXME delete, duplicate of ThreeCamera
export type ThreeCameras = PerspectiveCamera | OrthographicCamera;

export type ThreeCamera = PerspectiveCamera | OrthographicCamera;

export type ApplicationObject = any;

export type Uuid = string;

// TODO doc
export type StoreSyncableTypes = Vector2 | Vector3 | Vector4 | Matrix3 | Matrix4 | Quaternion | Color;
export type StoreSynced<T extends StoreSyncableTypes> = T;

////////////////////////////////////////////////////////////////////////////////
// SCENES
////////////////////////////////////////////////////////////////////////////////

export type MainScene = Scene;

export type DrawnOverScene = Scene;

export type DrawnOverSceneLimitbox = Scene;

export type DrawnOverScenes = DrawnOverScene | DrawnOverSceneLimitbox;

////////////////////////////////////////////////////////////////////////////////
// THREE.JS
////////////////////////////////////////////////////////////////////////////////

// Types corresponding to three.js definition, but in raw array form.

export type SVector2 = [number, number];
export type SVector3 = [number, number, number];
export type SVector4 = [number, number, number, number];

export type SQuaternion = SVector4;

export type SMatrix3 = [number, number, number, number, number, number, number, number, number]; // 3x3
export type SMatrix4 = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]; // 4x4

export type SColor = [number, number, number, number];

export type SThreeTypes =
  SVector2
  | SVector3
  | SVector4
  | SQuaternion
  | SMatrix3
  | SMatrix4
  | SColor;

////////////////////////////////////////////////////////////////////////////////
//
////////////////////////////////////////////////////////////////////////////////

// FIXME rename
/**
 * Represents bounding box of a node. Used for storing bounding box of the
 * whole point cloud in the PointCloudManifestFile file.
 */
export type BoundingBoxNode =
  {
    // low corner of box (minimum extreme)
    lx: number,
    ly: number,
    lz: number,

    // high corner of box (maximum extreme)
    ux: number,
    uy: number,
    uz: number,
  };

////////////////////////////////////////////////////////////////////////////////
// APP GENERAL
////////////////////////////////////////////////////////////////////////////////

/**
 * New format of application manifest file.
 */
export type ModelManifestFile =
  {
    modelName: string,
    modelPublicName?: string,

    cadDirectory?: string,
    pointCloudDirectory?: string,

    // possibly other interesting info about the model...
  };

/**
 * Object with general application info. Injected by Webpack at compilation
 * time.
 */
export type AppInfo =
  {
    appAudienceType: AppAudienceTypes,

    /**
     * [DEV] If TRUE, the viewer app won't be executed. Only necessary init
     * steps will be performed (retrieval of manifest files, store creatio etc.)
     * so that UI can be displayed. This is useful because when we're developing
     * UI, we don't want viewer app to load, it slows things down.
     */
    _dev_uiOnly?: boolean,

    /**
     * TODO doc
     */
    _dev_conversionInteractive?: boolean,

    /**
     * TRUE if the application was compiled in "development" mode.
     * Obviously, it always have opposite value than .isProductionBuild.
     */
    isDevBuild: boolean,

    /**
     * TRUE if the application was compiled in "production" mode.
     */
    isProductionBuild: boolean,

    /**
     * Directory with model. Defined only when .appAudienceType is STANDALONE_APP,
     * i.e. for standalone applications. For other audiences, model base
     * directory is retrieved via different means.
     */
    modelBaseDirectory?: string,

    /**
     * Version of the app as written in `package.json` at the time of
     * the compilation.
     */
    appVersion: string,

    /**
     * SHA of the last git commit on the currently checked out branch, i.e. hash
     * of the commit from which the app is being compiled.
     *
     * Only populated when building for production.
     */
    lastCommitHash?: string,

    /**
     * UTC time when the app was compiled.
     */
    compiledAt: string,
  };


////////////////////////////////////////////////////////////////////////////////
