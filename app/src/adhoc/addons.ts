// Ad-hoc functionality for Dotviewer.
// Version 1.0
 // 1.0: Integrated into the app (no longer really "ad-hoc")
 // 0.6: Fix loading config from URL (earlier, extractQueryParamConfigFromUrlBar didn't return parsed config from `decodeParamConfig` call)
 // 0.5: Added support for config override specification that can be defined before this script is loaded.
 // 0.4: Added support for applying hard-coded config from share link value.
 // 0.3: Added support for different default config, logo visual options
 // 0.2: Added support for WebGL feature detection, tuned logo display for small screens (CSS)
 // 0.1: Initial version

/////////////////////////////////////

import {AppState} from "../store/state/definition/AppState";
import {reduxActionsUiOld} from "../store/StateManager";

import companyLogoImage from "../../assets/ui/images/brand-company/company-logo.png";
import {injectCss} from "../viewer/js/utils/MiscUtils";
import {
  cameraOrthoNearTypeSelector, cameraTargetVisibleSelector,
  cameraWarnAboutTargetNearSelector
} from "../store/selectors/cameraSelectors";

const ADDON_VERSION = "1.0";
console.log(`The app is using add-on version ${ADDON_VERSION} (integrated)`);

const CUR_CONFIG_TYPE = "SIMPLE_STATE_SETUP_V2";


export function initAddonLogo(DISPLAY_LOGO = true)
{
  if (!DISPLAY_LOGO)
  {
    return;
  }

  ////////////////////////////////////////////////////////////////////////////////
  // LOGO WATERMAK
  ////////////////////////////////////////////////////////////////////////////////

  function injectCss (inlineCss: string)
  {
    const css = inlineCss;
    const head = document.head || document.getElementsByTagName ("head")[0];
    const style = document.createElement ("style");

    style.type = "text/css";

    // @ts-ignore it's ok, we know it has .styleSheet property
    if (style.styleSheet)
    {
      // @ts-ignore it's ok, we know it has .styleSheet property
      style.styleSheet.cssText = css;
    }
    else
    {
      style.appendChild (document.createTextNode (css));
    }

    head.appendChild (style);
  }

  // pair [large screen size, small screen size]
  const LOGO_SIZES =
    {
      "tiny": ["1rem", "0.5rem"],
      "small": ["2rem", "1rem"],
      "big": ["5rem", "2.5rem"],

      // default
      true: ["5rem", "2.5rem"],
    };

  if (DISPLAY_LOGO)
  {
    const logoSize = LOGO_SIZES["big"];

    injectCss (`
    .watermarkLogo
    {
      position: absolute; 
      z-index: 999999; 
      top: 0; 
      left: 50%; 
      transform: translateX(-50%); 
      height: ${logoSize[0]};
    }
  
    @media (max-width:959.95px)
    {
      .watermarkLogo
      {
        height: ${logoSize[1]};
        bottom: 0;
        right: 0;
        left: unset;
        top: unset;
        transform: unset;
      } 
    }
  `);

    (function initWatermark()
    {
      const elem = document.createElement("div");

      document.body.appendChild(elem);

      elem.outerHTML =
        `
  <a href="https://www.g4d.cz" target="_blank" class="watermarkLogo">
  <img 
  alt="Logo"
  src="${companyLogoImage}"
  style="height: 100%;" 
  />
  </a>
      `;
    })();
  }
}


// would be better not to expose as a global variable, but whatever
window.dotviewer_addons =
  {
    generateAndDisplayShareLink()
    {
      displayShareLinkPopup( getUrlForQueryParamConfig (createQueryParamConfig()) );
    }
  };

let stateFromConfigToUse;

function _parseStateFromUrlOrInlineVariable()
{
  function resolveDefaultConfigOverride()
  {
    // A convenience variable representing the same thing as `defaultConfigOverride` below,
    // but you can drop share-link string into it.
    // If specified, it has priority over `defaultConfigOverride`.
    const configUrlOverride = sanitizeSharelink(
      undefined
    );

    const defaultConfigOverride = configUrlOverride ? decodeParamConfig (configUrlOverride) :
      {
        configType: CUR_CONFIG_TYPE,

        // You can add config options here, they will override default options
        // in the source code of app. However, this config will be applied ONLY in case when:
        // - window.config_override is empty, and
        // - no config was passed through URL query!

        // cameraPosition: undefined,
        // cameraQuaternion: undefined,
        // cameraTarget: undefined,
        // cameraNear: undefined,
        // cameraFar: undefined,
        // cameraFov: undefined,
        //
        // limitboxPosition: undefined,
        // limitboxQuaternion: undefined,
        // limitboxScale: undefined,
        // limitboxActive: undefined,
        // limitboxVisible: undefined,
        //
        // displayResolutionCoeff: undefined,
        // displayMinNodePixelSize: undefined,
        // displayMaxVisiblePoints: undefined,
        // displayBackgroundColor: undefined,
        // displayQuality: undefined,
        //
        // clipMode: undefined,
        // edlNeighborCount: undefined,
        // edlRadius: undefined,
        // edlStrength: undefined,
        // maxSize: undefined,
        // minSize: undefined,
        // opacity: undefined,
        // pointColorType: undefined,
        // pointShape: undefined,
        // pointSize: undefined,
        // pointSizeType: undefined,
        // singlePointColor: undefined,
        // useEDL: undefined,
        // useLogarithmicDepthBuffer: undefined,
        // useSinglePointColor: undefined,
      };

    return defaultConfigOverride;
  }

  const queryParamConfig = extractQueryParamConfigFromUrlBar();

  if (queryParamConfig)
  {
    console.log("Addons: Using config from URL.", queryParamConfig);

    return queryParamConfig;
  }

  if (window.config_override)
  {
    const configOverride = decodeParamConfig(window.config_override);

    console.log("Addons: Using (hard-coded) config from inline (global) variable.", configOverride);

    return configOverride;
  }

  const defaultConfigOverride = resolveDefaultConfigOverride();

  console.log("Addons: Using default config.", defaultConfigOverride);

  return defaultConfigOverride;
}

/**
 * If true, the state config (initialized via {@link initStateFromConfigToUse},
 * in practice parsed from inline global variable or from URL etc.) is valid.
 *
 * If false, it's invalid (e.g. older version for which we don't currently
 * provide migration).
 */
let isConfigValid = true;

function initStateFromConfigToUse()
{
  // The priority of config sources:
  // 1) Config in URL (http://127.0.0.1:8080/build/dotviewer_standard/dotviewer.html?config=eyJjb25...etc...)
  // 2) Config from `window.config_override` ("http://127.0.0.1:8080/build/dotviewer_standard/dotviewer.html?config=eyJjb25...etc..."), usually set manually ad-hoc in compiled `dotviewer.html`
  // 3) Default config (see `resolveDefaultConfigOverride`)
  stateFromConfigToUse = _parseStateFromUrlOrInlineVariable();

  // if we detect an older type of config, we cannot initialize state using
  // it - it's similar, but not exactly
  // TODO would be nice to provide a migration from v1 to v2
  if (stateFromConfigToUse.configType === "SIMPLE_STATE_SETUP_V1")
  {
    console.error(`Addons: Cannot initialize app state based on share link feature - unsupported config type (older V1 version).`);

    isConfigValid = false;
  }
}

/**
 * Applies options which can be comfortably applied directly into app state.
 */
export function applyConfigFromUrlOrInlineVariablePart1(state: AppState): AppState
{
  initStateFromConfigToUse();

  if (!isConfigValid)
  {
    // config is not valid, return unmodified state
    return state;
  }

  let {
    //configType,

    // (cannot be comfortably applied directly into options)
    //
    // cameraPosition,
    // cameraQuaternion,
    // cameraTarget,
    // cameraNear,
    // cameraFar,
    // cameraFov,

    cameraOrthoNearType,
    cameraWarnAboutTargetNear,
    cameraTargetVisible,

    // (cannot be comfortably applied directly into options)
    //
    // limitboxPosition,
    // limitboxQuaternion,
    // limitboxScale,
    // limitboxActive,
    // limitboxVisible,

    displayResolutionCoeff,
    displayMinNodePixelSize,
    displayMaxVisiblePoints,
    displayBackgroundColor,
    displayQuality,

    clipMode,
    edlPassType,
    edlNeighborCount,
    edlRadius,
    edlStrength,
    edlStrengthAmplified,
    maxSize,
    minSize,
    opacity,
    pointColorType,
    // `pointShape` not working for some reason, we have to defer setting it
    // into `applyConfigFromUrlOrInlineVariablePart2` and use direct modification
    //
    //pointShape,
    pointSize,
    pointSizeType,
    singlePointColor,
    // `useEDL` not working for some reason, we have to defer setting it
    // into `applyConfigFromUrlOrInlineVariablePart2` and use direct modification
    //
    // useEDL,
    useLogarithmicDepthBuffer,
    useSinglePointColor,
  } = stateFromConfigToUse;

  const cameraSettingsGeneral: Partial<AppState["options"]["cameraSettings"]["general"]> =
    {
      cameraTargetVisible,
      cameraOrthoNearType,
      cameraWarnAboutTargetNear,
    };

  const displaySettings: Partial<AppState["options"]["displaySettings"]> =
    {
      displayQuality,
      displayResolutionCoeff,
      displayBackgroundColor,
      displayMaxVisiblePoints,
      displayMinNodePixelSize,
    };

  const materialSettings: Partial<AppState["options"]["materialSettings"]> =
    {
      clipMode,
      edlPassType,
      edlNeighborCount,
      edlRadius,
      edlStrength,
      edlStrengthAmplified,
      maxSize,
      minSize,
      opacity,
      pointColorType,
      //pointShape,
      pointSize,
      pointSizeType,
      singlePointColor,
      //useEDL,
      useLogarithmicDepthBuffer,
      useSinglePointColor,
    };

  state.options.cameraSettings.general =
    {
      ...state.options.cameraSettings.general,
      ...removeUndefinedPropertiesFromObject (cameraSettingsGeneral),
    };

  state.options.displaySettings =
    {
      ...state.options.displaySettings,
      ...removeUndefinedPropertiesFromObject (displaySettings),
    };

  state.options.materialSettings =
    {
      ...state.options.materialSettings,
      ...removeUndefinedPropertiesFromObject (materialSettings),
    };

  return state;
}

/**
 * Applies options which cannot be comfortably applied directly into options (or
 * it doesn't work for some reason). Options are applied by calling app functions
 * that directly modify app structures (very fragile, but it is what it is).
 */
export function applyConfigFromUrlOrInlineVariablePart2()
{
  if (!isConfigValid)
  {
    // config is not valid, so do nothing
    return;
  }

  function applyConfigPart2()
  {
    let {
      cameraType,

      cameraPosition,
      cameraQuaternion,

      cameraTarget,
      cameraNear,
      cameraFar,
      cameraFov,

      cameraOrthoZoom,

      cameraOrthoLeft,
      cameraOrthoRight,
      cameraOrthoTop,
      cameraOrthoBottom,

      limitboxPosition,
      limitboxQuaternion,
      limitboxScale,
      limitboxActive,
      limitboxVisible,

      pointShape,

      useEDL,
    } = stateFromConfigToUse;

    window.app.masterCamera.changeCameraNavigationView ({
      cameraActiveType: cameraType,
      cameraPosition,
      cameraRotation: cameraQuaternion,
      cameraTarget,
      cameraNearPerspective: cameraNear,
      cameraFarPerspective: cameraFar,
      cameraFovPerspective: cameraFov,
    });

    // note: it's important that we set these ortho cam properties (zoom, left,
    // right etc.) AFTER `changeCameraNavigationView` is called (since it
    // internally calls function for deriving ortho cam from perspective, which
    // modifies left, right etc. - but we need to set the exact values!)
    if (typeof cameraOrthoZoom !== "undefined")
    {
      window.app.masterCamera.getOrthoCameraThree().zoom = cameraOrthoZoom;
    }

    if (typeof cameraOrthoLeft !== "undefined")
    {
      window.app.masterCamera.getOrthoCameraThree().left = cameraOrthoLeft;
    }

    if (typeof cameraOrthoRight !== "undefined")
    {
      window.app.masterCamera.getOrthoCameraThree().right = cameraOrthoRight;
    }

    if (typeof cameraOrthoTop !== "undefined")
    {
      window.app.masterCamera.getOrthoCameraThree().top = cameraOrthoTop;
    }

    if (typeof cameraOrthoBottom !== "undefined")
    {
      window.app.masterCamera.getOrthoCameraThree().bottom = cameraOrthoBottom;
    }


    if (typeof limitboxPosition !== "undefined")
    {
      window.limitbox._box.position.set(...limitboxPosition);
    }

    if (typeof limitboxQuaternion !== "undefined")
    {
      window.limitbox._box.quaternion.set(...limitboxQuaternion);
    }

    if (typeof limitboxScale !== "undefined")
    {
      window.limitbox._box.scale.set(...limitboxScale);
    }

    if (typeof limitboxActive !== "undefined")
    {
      reduxActionsUiOld.changeLimitboxActive(limitboxActive);
    }

    if (typeof limitboxVisible !== "undefined")
    {
      reduxActionsUiOld.changeLimitboxVisible(limitboxVisible);
    }

    window.limitbox.update(true);



    const webglFeatures = checkFeatureSupport();

    // forbid EDL if not supported
    if (useEDL && !webglFeatures.EDL)
    {
      console.log("EDL feature cannot work on this device (OES_texture_float extension not supported), turning it off.");

      useEDL = false;

      // models with EDL are usually without color so unavailability of EDL is a deal-breaker, so at least inform about the error
      alert("This device does not support OES_texture_float WebGL extension (necessary for EDL shading). The model may not be displayed properly - if that's the case, please use a different device to view the model.");
    }

    // forbid paraboloid/splat shape if not supported
    if ((pointShape === "PARABOLOID") && !webglFeatures.PARABOLOID_POINT_SHAPE)
    {
      console.log("Paraboloid point shapes cannot work on this device (EXT_frag_depth not supported), switching to circle shape.");

      pointShape = "CIRCLE";
    }
    else if ((pointShape === "SPLAT") && !webglFeatures.SPLAT_POINT_SHAPE)
    {
      console.log("Splat point shapes cannot work on this device (OES_texture_float not supported), switching to circle shape.");

      pointShape = "CIRCLE";
    }

    if (typeof pointShape !== "undefined")
    {
      reduxActionsUiOld.changePointShape (pointShape);
    }

    if (typeof useEDL !== "undefined")
    {
      reduxActionsUiOld.changeUseEdl (useEDL);
    }
  }

  const tryInterval = setInterval(() =>
  {
    if (window.app && window.limitbox)
    {
      clearInterval(tryInterval);

      applyConfigPart2();
    }
  }, 50);
}


function removeUndefinedPropertiesFromObject(obj)
{
  for (const [key,val] of Object.entries(obj))
  {
    if (typeof val === "undefined")
    {
      delete obj[key];
    }
  }

  return obj;
}

// strips domain from the sharelink (i.e. strips "http://g4d2.masterinter.net/demo/castle/dotviewer.html?config=")
function sanitizeSharelink(sharelinkUrl: string)
{
  if (!sharelinkUrl)
  {
    return null;
  }

  const matches = sharelinkUrl.match(/.*\?config=(.*)/);

  if (matches && (matches.length > 1))
  {
    return matches[1];
  }
  else
  {
    return sharelinkUrl;
  }
}

// checks whether webgl features that are used during some settings are
// available on the client
function checkFeatureSupport()
{
  const gl = document.createElement("canvas").getContext("webgl");

  if (!gl)
  {
    console.error ("Cannot find out whether some webgl features are supported - no context available.");
    console.warn("As we were unable to verify that all used webgl features are available, it may happen that some used webgl features are actually not supported on this device. That means the app may not work (usually this is the case with mobile devices and active EDL or paraboloid/splat point shapes.");
  }

  // (note: usually unsupported on mobile phones, as of 2020)
  const EXT_frag_depth = Boolean (gl.getExtension ("EXT_frag_depth"));

  // OES_texture_float extension
  const floatFragmentTextures = Boolean (gl.getExtension ("OES_texture_float"));

  const features =
    {
      EDL                   : floatFragmentTextures,
      SPLAT_POINT_SHAPE     : floatFragmentTextures,
      PARABOLOID_POINT_SHAPE: EXT_frag_depth,
    };

  return features;
}

function decodeParamConfig (encodedConfigAsBase64: string)
{
  if (!encodedConfigAsBase64)
  {
    return null;
  }

  return JSON.parse(atob(decodeURIComponent(encodedConfigAsBase64)));
}

function createQueryParamConfig()
{
  window.app.masterCamera.syncCameraPoses();

  const cameraType = window.app.masterCamera.getCurCameraType();

  // poses of perspective and ortho cam are identical, so grab e.g. from perspective
  const cameraPosition = window.app.masterCamera.getPerspectiveCameraThree().position;
  const cameraQuaternion = window.app.masterCamera.getPerspectiveCameraThree().quaternion;

  const cameraTarget = window.app.appControl.masterNavigation._cameraTarget.position;

  // near and far of ortho cam is derived from perspective camera
  const cameraNear = window.app.masterCamera.getPerspectiveCameraThree().near;
  const cameraFar = window.app.masterCamera.getPerspectiveCameraThree().far;

  const cameraFov = window.app.masterCamera.getPerspectiveCameraThree().fov;

  const cameraOrthoLeft = window.app.masterCamera.getOrthoCameraThree().left;
  const cameraOrthoRight = window.app.masterCamera.getOrthoCameraThree().right;
  const cameraOrthoTop = window.app.masterCamera.getOrthoCameraThree().top;
  const cameraOrthoBottom = window.app.masterCamera.getOrthoCameraThree().bottom;
  const cameraOrthoZoom = window.app.masterCamera.getOrthoCameraThree().zoom;

  const _state: AppState = window.store.getState();

  const cameraTargetVisible = cameraTargetVisibleSelector(_state);
  const cameraOrthoNearType = cameraOrthoNearTypeSelector(_state);
  const cameraWarnAboutTargetNear = cameraWarnAboutTargetNearSelector(_state);

  const limitboxPosition = window.limitbox._box.position;
  const limitboxQuaternion = window.limitbox._box.quaternion;
  const limitboxScale = window.limitbox._box.scale;
  const limitboxActive = window.limitbox.isLimitboxActive();
  const limitboxVisible = window.limitbox.isLimitboxVisible();

  // TODO: for things pulled from the state like below, we should use selectors
  //  (like for camera target warning) instead of raw access like we're doing now

  const displayResolutionCoeff = window.store.getState().options.displaySettings.displayResolutionCoeff;
  const displayMinNodePixelSize = window.store.getState().options.displaySettings.displayMinNodePixelSize;
  const displayMaxVisiblePoints = window.store.getState().options.displaySettings.displayMaxVisiblePoints;
  const displayBackgroundColor = window.store.getState().options.displaySettings.displayBackgroundColor;
  const displayQuality = window.store.getState().options.displaySettings.displayQuality;

  const clipMode = window.store.getState().options.materialSettings.clipMode;
  const edlPassType = window.store.getState().options.materialSettings.edlPassType;
  const edlNeighborCount = window.store.getState().options.materialSettings.edlNeighborCount;
  const edlRadius = window.store.getState().options.materialSettings.edlRadius;
  const edlStrength = window.store.getState().options.materialSettings.edlStrength;
  const edlStrengthAmplified = window.store.getState().options.materialSettings.edlStrengthAmplified;
  const maxSize = window.store.getState().options.materialSettings.maxSize;
  const minSize = window.store.getState().options.materialSettings.minSize;
  const opacity = window.store.getState().options.materialSettings.opacity;
  const pointColorType = window.store.getState().options.materialSettings.pointColorType;
  const pointShape = window.store.getState().options.materialSettings.pointShape;
  const pointSize = window.store.getState().options.materialSettings.pointSize;
  const pointSizeType = window.store.getState().options.materialSettings.pointSizeType;
  const singlePointColor = window.store.getState().options.materialSettings.singlePointColor;
  const useEDL = window.store.getState().options.materialSettings.useEDL;
  const useLogarithmicDepthBuffer = window.store.getState().options.materialSettings.useLogarithmicDepthBuffer;
  const useSinglePointColor = window.store.getState().options.materialSettings.useSinglePointColor;

  return {
    configType: CUR_CONFIG_TYPE,

    cameraType: cameraType,

    cameraPosition: cameraPosition.toArray(),
    cameraQuaternion: cameraQuaternion.toArray(),
    cameraTarget: cameraTarget.toArray(),
    cameraNear: cameraNear,
    cameraFar: cameraFar,
    cameraFov: cameraFov,

    cameraOrthoZoom,
    cameraOrthoLeft,
    cameraOrthoRight,
    cameraOrthoTop,
    cameraOrthoBottom,

    cameraTargetVisible,
    cameraOrthoNearType,
    cameraWarnAboutTargetNear,

    limitboxPosition: limitboxPosition.toArray(),
    limitboxQuaternion: limitboxQuaternion.toArray(),
    limitboxScale: limitboxScale.toArray(),
    limitboxActive: limitboxActive,
    limitboxVisible: limitboxVisible,

    displayResolutionCoeff: displayResolutionCoeff,
    displayMinNodePixelSize: displayMinNodePixelSize,
    displayMaxVisiblePoints: displayMaxVisiblePoints,
    displayBackgroundColor: [...displayBackgroundColor],
    displayQuality: displayQuality,

    clipMode: clipMode,
    edlPassType,
    edlNeighborCount: edlNeighborCount,
    edlRadius: edlRadius,
    edlStrength: edlStrength,
    edlStrengthAmplified,
    maxSize: maxSize,
    minSize: minSize,
    opacity: opacity,
    pointColorType: pointColorType,
    pointShape: pointShape,
    pointSize: pointSize,
    pointSizeType: pointSizeType,
    singlePointColor: [...singlePointColor],
    useEDL: useEDL,
    useLogarithmicDepthBuffer: useLogarithmicDepthBuffer,
    useSinglePointColor: useSinglePointColor,
  };
}

function getUrlForQueryParamConfig (config)
{
  const encodedConfigAsBase64 = encodeURIComponent(btoa(JSON.stringify(config)));

  let origin;

  // (so we can use share link also during dev locally when origin
  // is being reported is "null")
  if (window.location.href.startsWith("file://"))
  {
    origin = "file://";
  }
  else
  {
    origin = window.location.origin;
  }

  const baseAppAddress = origin + window.location.pathname;

  return `${baseAppAddress}?config=${encodedConfigAsBase64}`;
}

function extractQueryParamConfigFromUrlBar()
{
  const search = window.location.search;

  const CONFIG_QUERY = "?config=";

  if (search && search.indexOf(CONFIG_QUERY) === 0)
  {
    const encodedConfigAsBase64 = search.substring(CONFIG_QUERY.length);

    return decodeParamConfig (encodedConfigAsBase64);
  }
  else
  {
    return false;
  }
}

function displayShareLinkPopup(shareLinkStr: string)
{
  const cntChars = shareLinkStr.length;

  console.info(`Share link URL character length: ${cntChars}.`);

  const elem = document.createElement("div");

  document.body.appendChild(elem);

  const id = Date.now();
  const wrappedElemId = `shareWrapper-${id}`;
  const closeCrossElemId = `shareLinkClose-${id}`;
  const textareaElemId = `shareTextarea-${id}`;
  const copyResultElemId = `shareCopyResult-${id}`;
  const copyButtonElemId = `shareCopyButton-${id}`;

  elem.outerHTML = `
    <div id="${wrappedElemId}" style="z-index: 9999; position: absolute; left: 0; top: 0; width: 100%; height: 100%; background: rgba(16, 23, 38, 0.9);">
      <div style="position: absolute; left: 50%; top: 50%; transform: translateX(-50%) translateY(-50%);background: gray;padding: 1rem;width: 40%;border: 1px solid black;">
        <div style="width: 100%;margin-bottom: 0.9rem;font-family: Verdana;color: white;">Share link for the current view <span style="float: right;font-size: 2rem;color: #ff8b8b;cursor: pointer;" id="${closeCrossElemId}">&#10005;</span></div>
        <textarea id="${textareaElemId}" style="width: 100%; padding: 0.3rem; min-height: 16rem;" readonly="readonly">${shareLinkStr}</textarea>
        <div style="margin-top: 1rem;">
          <div id="${copyResultElemId}" style="display: inline-block; padding: 6px; "></div>
          <div id="${copyButtonElemId}" style="display: inline-block; color: #fff88a; border: 0px solid #fff; padding: 6px; background-color: #444; float: right; cursor: pointer;">Copy to clipboard</div>
        </div>
      </div>
    </div>
  `;

  const wrapperElem = document.getElementById(wrappedElemId);

  function closePopup()
  {
    wrapperElem.remove();
  }

  document.getElementById(closeCrossElemId).addEventListener("click", (ev) =>
  {
    closePopup();
  });

  wrapperElem.addEventListener("click", (ev) =>
  {
    console.log(ev);

    if (ev.target === wrapperElem)
    {
      closePopup();
    }
  });

  const linkTextareaElem = document.getElementById(textareaElemId);
  document.getElementById(textareaElemId).addEventListener("click", (ev) =>
  {
    linkTextareaElem.focus();
    linkTextareaElem.select();
  });

  const copyResultElem = document.getElementById(copyResultElemId);

  // https://codeburst.io/copy-text-to-clipboard-using-javascript-e2c97ca2c9cf
  function copy (el, textToCopy)
  {
    try
    {
      if ((navigator).clipboard)
      {
        (navigator).clipboard.writeText(textToCopy);
      }
      else if ((window).clipboardData)
      {  // IE
        (window).clipboardData.setData('text', textToCopy);
      }
      else
      {  // other browsers, iOS, Mac OS
        copyToClipboard(el);
      }

      // copy ook
      copyResultElem.innerHTML = 'Copied to the clipboard.';
      copyResultElem.style.color = "#81ff81";
    }
    catch (e)
    {
      // copy failed
      copyResultElem.innerHTML = "Unable to copy to the clipboard, please copy manually by CTRL+C.";
      copyResultElem.style.color = "#ffb1b1";
    }
  }

  function copyToClipboard (el)
  {
    const oldContentEditable = el.contentEditable;
    const oldReadOnly = el.readOnly;

    try
    {
      el.contentEditable = 'true';  // specific to iOS
      el.readOnly = false;
      copyNodeContentsToClipboard(el);
    }
    finally
    {
      el.contentEditable = oldContentEditable;
      el.readOnly = oldReadOnly;
    }
  }

  function copyNodeContentsToClipboard (el)
  {
    const range = document.createRange();
    const selection = window.getSelection();
    range.selectNodeContents(el);
    selection.removeAllRanges();

    selection.addRange(range);
    el.setSelectionRange(0, 999999);

    document.execCommand('copy');
  }

  document.getElementById(copyButtonElemId).addEventListener("click", (ev) =>
  {
    copy (linkTextareaElem, shareLinkStr);
  });
}
