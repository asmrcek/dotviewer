import {
  boxVolumesPlainReducer,
  limitboxSettingsReducer
} from "./volumes/boxVolumesReducers";
import {defaultAppState} from "../state/definition/default/defaultAppState";
import {combineReducers} from "redux";
import {generateCombinedReducerForVisualizationSettings} from "./visualization/visualizationReducers";
import {materialSettingsReducer} from "./materialSettings/materialSettingsReducers";
import {
  cameraSettingsGeneralReducer,
  currentCameraNavigationReducer
} from "./cameraSettings/cameraSettingsReducers";
import {
  dragNavReducer,
  flyNavReducer,
  navigationSettingsGeneralReducer,
  orbitNavReducer
} from "./navigation/navigationReducers";
import {devSettingsReducer} from "./devSettings/devSettingsReducers";
import {displaySettingsReducer} from "./displaySettings/displaySettingsReducers";
import {generalSettingsReducer} from "./generalSettings/generalSettingsReducers";

////////////////////////////////////////////////////////////////////////////////

/**
 * This file contains the root reducer for the Redux store.
 */

////////////////////////////////////////////////////////////////////////////////

// Note: when creating/modifying root reducer, ensure that every .combineReducers()
// is called only once and not always when a reducer is executed.

export const rootReducer = combineReducers (
  {
    // TODO temporary
    ui: (state = defaultAppState.ui, action) => state,
    // TODO temporary
    viewer: (state = defaultAppState.viewer, action) => state,

    serializedObjects: combineReducers (
      {
        // TODO temporary
        cameraViewStates: (state = defaultAppState.serializedObjects.cameraViewStates, action) =>
        {
          return state;
        },

        boxVolumesPlain: boxVolumesPlainReducer,
      }),

    options: combineReducers (
      {
        generalSettings: generalSettingsReducer,

        cameraSettings: combineReducers (
          {
            general                : cameraSettingsGeneralReducer,
            currentCameraNavigation: currentCameraNavigationReducer,
          }),

        limitboxSettings: limitboxSettingsReducer,

        navigationSettings: combineReducers (
          {
            general : navigationSettingsGeneralReducer,
            orbitNav: orbitNavReducer,
            flyNav  : flyNavReducer,
            dragNav : dragNavReducer,
          }),

        displaySettings: displaySettingsReducer,

        materialSettings: materialSettingsReducer,

        devSettings: devSettingsReducer,

        visualizationSettings: generateCombinedReducerForVisualizationSettings(),
      }),
  }
);
