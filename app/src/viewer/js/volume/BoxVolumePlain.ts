import {BoxVolume} from "./BoxVolume";
import {BoxVolumeOpts, BoxVolumePlainOpts} from "./types";
import {HandleGlyph} from "../glyphs/HandleGlyph";
import {Selector} from "reselect";
import {AppState} from "../../../store/state/definition/AppState";
import {
  Serializable} from "../../../store/state/types/serializedObjectsTypes";
import {
  boxVolumePlainSelector,
  boxVolumesPlainSelector
} from "../../../store/selectors/volumes/boxVolumesSelectors";
import {changeMatrixBoxVolumePlain} from "../../../store/actions";
import {SMatrix4} from "../../../types/types";
import {Matrix4} from "three";
import {
  SBoxVolumePlain,
  SLimitbox
} from "../../../store/state/types/volumes/boxVolumeTypes";

////////////////////////////////////////////////////////////////////////////////

/**
 * For measuring box volumes.
 */
class BoxVolumePlain extends BoxVolume implements Serializable<SBoxVolumePlain>
{
  constructor ({
                 scene,
                 sceneMain,
                 appControl,
                 masterCamera,
                 masterRenderer,
                 picking,
                 uiInterfaceForViewer,
                 applicationWindow,
                 objectManager,
                 visible,
                 displayCaption,
                 handleGlyphOptions = HandleGlyph.Options.PlainBoxVolumeHandleOptions,
                 boxMesh,
                 store,
                 cameraTarget,
                 serializedObjectForInitialization,
               }: BoxVolumePlainOpts)
  {
    super ({
      scene,
      sceneMain,
      appControl,
      masterCamera,
      masterRenderer,
      picking,
      uiInterfaceForViewer,
      applicationWindow,
      objectManager,
      visible,
      displayCaption,
      handleGlyphOptions,
      boxMesh,
      store,
      cameraTarget,

      serializedObjectForInitialization,
      serializedObjectSelector: () =>
      {
        return boxVolumePlainSelector (serializedObjectForInitialization.uuid, store.getState());
      },
    } as BoxVolumeOpts);

    /////////////////////////////////////////////////////////

    ////////////////////////////////////////////////////////
    // SUBSCRIPTIONS
    ////////////////////////////////////////////////////////

    // TODO we need to save the selector so we can later use it as an argument into storeWatcher.dispatch()
    // TODO think of how to save the selectors... save on instance? Or create some kind of map in selectors.ts accessed by uuid?
    //      Or rather, accessed by the this._serializedObjectSelector?
    this._matrixChangeSelector = () =>
    {
      return this._serializedObjectSelector().matrix;
    };

    this._storeWatcher.watchChange(
      {
        selector: this._matrixChangeSelector,
        //changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraActiveTypeSelector>) =>
        changeCallback: (value: SMatrix4) =>
        {
          console.log("Matrix change of box volume with uuid", this._serializedObjectSelector().uuid, " to: ", value);

          // TODO extract this to some helper function
          this._box.matrix.identity();
          this._box.applyMatrix (new Matrix4().fromArray(value));

          this.update (true);
        },
        fireOnInit: false,
        propertyName: "_serializedObjectSelector().matrix in box volume",
      });

    ////////////////////////////////////////////////////////

    // TODO look into store whether it shall be visible or not, for now, show and make active

    this.showVisually();
    this.turnEventReceivingOn();
  }

  // reduxActions.changeMatrixBoxVolumePlain("E31106F5-9FD2-492B-9119-D9273BBED48C", new THREE.Matrix4().toArray())

  protected _updateBoxMatrices()
  {
    this._storeWatcher.dispatchWithGuard(this._matrixChangeSelector, changeMatrixBoxVolumePlain (this._serializedObjectSelector().uuid,
      this._box.matrix.toArray() as SMatrix4));
  }
}

////////////////////////////////////////////////////////////////////////////////

export {BoxVolumePlain};
