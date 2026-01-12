// Ad-hoc functionality for an older version of Dotviewer.
// Version 0.6
 // 0.6: Fix loading config from URL (earlier, extractQueryParamConfigFromUrlBar didn't return parsed config from `decodeParamConfig` call)
 // 0.5: Added support for config override specification that can be defined before this script is loaded.
 // 0.4: Added support for applyng hard-coded config from share link value.
 // 0.3: Added support for different default config, logo visual options
 // 0.2: Added support for WebGL feature detection, tuned logo display for small screens (CSS)
 // 0.1: Initial version
 
/////////////////////////////////////

// You can insert sharelink value (the string after ?config=) into this variable to use a particular config as hard-coded.
// Please set to empty string "" or null when you don't want to use a particular hard-coded config.
// This variable shouldn't be used if you don't know what you're doing! If you want to set an override config, it's better to do it in the appropriate dotviewer.html file, in the <script> tag before this script is included.
// (note: the config will be applied ONLY in case when no config was passed through URL query)
var masterConfigOverride = null;

if ((typeof config_override !== "undefined") && Boolean (config_override))
{
  if ((typeof masterConfigOverride !== "undefined") && Boolean (masterConfigOverride))
  {
    console.warn ("A config override was already defined (probably in the HTML file), but it will be overriden with the master config override.");
  }
}

if ((typeof masterConfigOverride !== "undefined") && Boolean (masterConfigOverride))
{
  config_override = masterConfigOverride;
}

if ((typeof config_override !== "undefined") && Boolean (config_override))
{
  config_override = sanitizeSharelink (config_override);
}

// strips domain from the sharelink (i.e. strips "http://g4d2.masterinter.net/demo/castle/dotviewer.html?config=")
function sanitizeSharelink(sharelinkUrl)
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

/////////////////////////////////////

(function addons()
{
  const ADDON_VERSION = "0.6";
  console.log(`The app is using add-on version ${ADDON_VERSION}`);

  const CONFIG_TYPE_V1 = "SIMPLE_STATE_SETUP_V1";

////////////////////////////////////////////////////////////////////////////////
// CONFIG OVERRIDE
////////////////////////////////////////////////////////////////////////////////

  //const DISPLAY_LOGO = false;
  const DISPLAY_LOGO = true;
  //const DISPLAY_LOGO = "small";

  const defaultConfigOverride = decodeParamConfig (config_override) ||
    {
      configType: CONFIG_TYPE_V1,

      // You can add config options here, they will override default options 
      // in the app. However, this config will be applied ONLY in case when:
	  // - config_override is empty, and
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

////////////////////////////////////////////////////////////////////////////////
// LOGO WATERMAK
////////////////////////////////////////////////////////////////////////////////

  function injectCss (inlineCss)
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
      "tiny": ["2rem", "1rem"],
      "small": ["3rem", "1.5rem"],
      "big": ["6rem", "3rem"],

      // default
      true: ["6rem", "3rem"],
    };
  
  if (DISPLAY_LOGO)
  {
    const logoSize = LOGO_SIZES[DISPLAY_LOGO];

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
<a href="https://www.g4d.cz" target="_blank" alt="https://www.g4d.cz" class="watermarkLogo">
<img 
src=" data:image/png;base64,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"
style="height: 100%;" 
/>
</a>
    `;
    })();
  }

////////////////////////////////////////////////////////////////////////////////

	  
  function decodeParamConfig (encodedConfigAsBase64)
  {
	if (!encodedConfigAsBase64)
	{
	  return null;
	}	
		
    return JSON.parse(atob(decodeURIComponent(encodedConfigAsBase64)));
  }

  (function initShareLinkFunctionality()
  {
    // Ad-hoc solution, ugly but better than nothing.
    // Methods for retrieval of most app state values, their serialization into
    // JSON, encoding into URL, and decoding from the URL and applying them.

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

    function init()
    {
      function createQueryParamConfig()
      {
        const cameraPosition = window.app.masterCamera.getCameraThree().position;
        const cameraQuaternion = window.app.masterCamera.getCameraThree().quaternion;
        const cameraTarget = window.app.appControl.masterNavigation._target;

        const cameraNear = window.app.masterCamera.getCameraThree().near;
        const cameraFar = window.app.masterCamera.getCameraThree().far;
        const cameraFov = window.app.masterCamera.getCameraThree().fov;

        const limitboxPosition = window.limitbox.box.position;
        const limitboxQuaternion = window.limitbox.box.quaternion;
        const limitboxScale = window.limitbox.box.scale;
        const limitboxActive = window.limitbox.limitboxActive;
        const limitboxVisible = window.limitbox.limitboxVisible;

        const displayResolutionCoeff = store.getObservableStore().displaySettings.displayResolutionCoeff.getValue();
        const displayMinNodePixelSize = store.getObservableStore().displaySettings.displayMinNodePixelSize.getValue();
        const displayMaxVisiblePoints = store.getObservableStore().displaySettings.displayMaxVisiblePoints.getValue();
        const displayBackgroundColor = store.getObservableStore().displaySettings.displayBackgroundColor.getValue();
        const displayQuality = store.getObservableStore().displaySettings.displayQuality.getValue();

        const clipMode = store.getObservableStore().materialSettings.clipMode.getValue();
        const edlNeighborCount = store.getObservableStore().materialSettings.edlNeighborCount.getValue();
        const edlRadius = store.getObservableStore().materialSettings.edlRadius.getValue();
        const edlStrength = store.getObservableStore().materialSettings.edlStrength.getValue();
        const maxSize = store.getObservableStore().materialSettings.maxSize.getValue();
        const minSize = store.getObservableStore().materialSettings.minSize.getValue();
        const opacity = store.getObservableStore().materialSettings.opacity.getValue();
        const pointColorType = store.getObservableStore().materialSettings.pointColorType.getValue();
        const pointShape = store.getObservableStore().materialSettings.pointShape.getValue();
        const pointSize = store.getObservableStore().materialSettings.pointSize.getValue();
        const pointSizeType = store.getObservableStore().materialSettings.pointSizeType.getValue();
        const singlePointColor = store.getObservableStore().materialSettings.singlePointColor.getValue();
        const useEDL = store.getObservableStore().materialSettings.useEDL.getValue();
        const useLogarithmicDepthBuffer = store.getObservableStore().materialSettings.useLogarithmicDepthBuffer.getValue();
        const useSinglePointColor = store.getObservableStore().materialSettings.useSinglePointColor.getValue();

        return {
          configType: "SIMPLE_STATE_SETUP_V1",

          cameraPosition: cameraPosition.toArray(),
          cameraQuaternion: cameraQuaternion.toArray(),
          cameraTarget: cameraTarget.toArray(),
          cameraNear: cameraNear,
          cameraFar: cameraFar,
          cameraFov: cameraFov,

          limitboxPosition: limitboxPosition.toArray(),
          limitboxQuaternion: limitboxQuaternion.toArray(),
          limitboxScale: limitboxScale.toArray(),
          limitboxActive: limitboxActive,
          limitboxVisible: limitboxVisible,

          displayResolutionCoeff: displayResolutionCoeff.toArray(),
          displayMinNodePixelSize: displayMinNodePixelSize,
          displayMaxVisiblePoints: displayMaxVisiblePoints,
          displayBackgroundColor: [...displayBackgroundColor],
          displayQuality: displayQuality,

          clipMode: clipMode,
          edlNeighborCount: edlNeighborCount,
          edlRadius: edlRadius,
          edlStrength: edlStrength,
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

      function setStateFromConfig(config)
      {
        let {
          configType,

          cameraPosition,
          cameraQuaternion,
          cameraTarget,
          cameraNear,
          cameraFar,
          cameraFov,

          limitboxPosition,
          limitboxQuaternion,
          limitboxScale,
          limitboxActive,
          limitboxVisible,

          displayResolutionCoeff,
          displayMinNodePixelSize,
          displayMaxVisiblePoints,
          displayBackgroundColor,
          displayQuality,

          clipMode,
          edlNeighborCount,
          edlRadius,
          edlStrength,
          maxSize,
          minSize,
          opacity,
          pointColorType,
          pointShape,
          pointSize,
          pointSizeType,
          singlePointColor,
          useEDL,
          useLogarithmicDepthBuffer,
          useSinglePointColor,
        } = config;

        if (config.configType === CONFIG_TYPE_V1)
        {
          const webglFeatures = checkFeatureSupport();

          // forbid EDL if not supported
          const defaultUseEdl = window.store.getObservableStore().materialSettings.useEDL.getValue();
          if ((defaultUseEdl || useEDL) && !webglFeatures.EDL)
          {
            console.log("EDL feature cannot work on this device (OES_texture_float extension not supported), turning it off.");

            useEDL = false;

            // models with EDL are usually without color so unavailability of EDL is a deal-breaker, so at least inform about the error
            alert("This device does not support OES_texture_float WebGL extension (necessary for EDL shading). The model may not be displayed properly - if that's the case, please use a different device to view the model.");
          }

          // forbid paraboloid/splat shape if not supported
          const defaultPointShape = window.store.getObservableStore().materialSettings.pointShape.getValue();
          if (((defaultPointShape === "PARABOLOID") || (pointShape === "PARABOLOID")) && !webglFeatures.PARABOLOID_POINT_SHAPE)
          {
            console.log("Paraboloid point shapes cannot work on this device (EXT_frag_depth not supported), switching to circle shape.");

            pointShape = "CIRCLE";
          }
          else if (((defaultPointShape === "SPLAT") || (pointShape === "SPLAT")) && !webglFeatures.SPLAT_POINT_SHAPE)
          {
            console.log("Splat point shapes cannot work on this device (OES_texture_float not supported), switching to circle shape.");

            pointShape = "CIRCLE";
          }


          if (typeof cameraPosition !== "undefined") window.app.masterCamera.getCameraThree().position.set (...cameraPosition);
          if (typeof cameraQuaternion !== "undefined") window.app.masterCamera.getCameraThree().quaternion.set (...cameraQuaternion);
          if (typeof cameraTarget !== "undefined") window.app.appControl.masterNavigation._target.set (...cameraTarget);

          // these are in store and it's easier to update them like this
          if (typeof cameraNear !== "undefined") window.store.getObservableStore().cameraSettings.cameraNear.setValue(cameraNear);
          if (typeof cameraFar !== "undefined") window.store.getObservableStore().cameraSettings.cameraFar.setValue(cameraFar);
          if (typeof cameraFov !== "undefined") window.store.getObservableStore().cameraSettings.cameraFovPerspective.setValue(cameraFov);

          if (typeof limitboxPosition !== "undefined") window.limitbox.box.position.set(...limitboxPosition);
          if (typeof limitboxQuaternion !== "undefined") window.limitbox.box.quaternion.set(...limitboxQuaternion);
          if (typeof limitboxScale !== "undefined") window.limitbox.box.scale.set(...limitboxScale);
          if (typeof limitboxActive !== "undefined") window.limitbox.limitboxActive = limitboxActive;
          if (typeof limitboxVisible !== "undefined") window.limitbox.limitboxVisible = limitboxVisible;
          window.limitbox.update (true);

          if (typeof displayQuality !== "undefined") window.store.getObservableStore().displaySettings.displayQuality.setValue(displayQuality);
          if (typeof displayResolutionCoeff !== "undefined") window.store.getObservableStore().displaySettings.displayResolutionCoeff.setValue(displayResolutionCoeff);
          if (typeof displayMinNodePixelSize !== "undefined") window.store.getObservableStore().displaySettings.displayMinNodePixelSize.setValue(displayMinNodePixelSize);
          if (typeof displayMaxVisiblePoints !== "undefined") window.store.getObservableStore().displaySettings.displayMaxVisiblePoints.setValue(displayMaxVisiblePoints);
          if (typeof displayBackgroundColor !== "undefined") window.store.getObservableStore().displaySettings.displayBackgroundColor.setValue(displayBackgroundColor);

          if (typeof clipMode !== "undefined") window.store.getObservableStore().materialSettings.clipMode.setValue(clipMode);
          if (typeof edlNeighborCount !== "undefined") window.store.getObservableStore().materialSettings.edlNeighborCount.setValue(edlNeighborCount);
          if (typeof edlRadius !== "undefined") window.store.getObservableStore().materialSettings.edlRadius.setValue(edlRadius);
          if (typeof edlStrength !== "undefined") window.store.getObservableStore().materialSettings.edlStrength.setValue(edlStrength);
          if (typeof maxSize !== "undefined") window.store.getObservableStore().materialSettings.maxSize.setValue(maxSize);
          if (typeof minSize !== "undefined") window.store.getObservableStore().materialSettings.minSize.setValue(minSize);
          if (typeof opacity !== "undefined") window.store.getObservableStore().materialSettings.opacity.setValue(opacity);
          if (typeof pointColorType !== "undefined") window.store.getObservableStore().materialSettings.pointColorType.setValue(pointColorType);
          if (typeof pointShape !== "undefined") window.store.getObservableStore().materialSettings.pointShape.setValue(pointShape);
          if (typeof pointSize !== "undefined") window.store.getObservableStore().materialSettings.pointSize.setValue(pointSize);
          if (typeof pointSizeType !== "undefined") window.store.getObservableStore().materialSettings.pointSizeType.setValue(pointSizeType);
          if (typeof singlePointColor !== "undefined") window.store.getObservableStore().materialSettings.singlePointColor.setValue(singlePointColor);
          if (typeof useEDL !== "undefined") window.store.getObservableStore().materialSettings.useEDL.setValue(useEDL);
          if (typeof useLogarithmicDepthBuffer !== "undefined") window.store.getObservableStore().materialSettings.useLogarithmicDepthBuffer.setValue(useLogarithmicDepthBuffer);
          if (typeof useSinglePointColor !== "undefined") window.store.getObservableStore().materialSettings.useSinglePointColor.setValue(useSinglePointColor);

          // it's not enough to flag visual view once (some race conditions probably), multiple times should be okay
          let cntCamForceUpdates = 20;
          const camForceUpdateInterval = setInterval (() =>
          {
            if (cntCamForceUpdates-- <= 0)
            {
              clearInterval(camForceUpdateInterval);
            }

            app.masterCamera.flagVisualViewChange();
          }, 100)
        }
        else
        {
          console.error(`Unknown URL query parameter config type '${configType}'.`);
        }
      }

      function displayShareLinkPopup(shareLinkStr)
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

        document.getElementById(closeCrossElemId).addEventListener("click", (ev) =>
        {
          console.log("click cross");

          document.getElementById(wrappedElemId).remove();
        });

        const linkTextareaElem = document.getElementById(textareaElemId);
        document.getElementById(textareaElemId).addEventListener("click", (ev) =>
        {
          console.log("click textarea");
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


      (function createShareLinkUiButton()
      {
        const elem = document.createElement("div");

        document.body.appendChild(elem);

        const elemId = `shareLinkUiButton-${Date.now()}`;

        elem.outerHTML = `
  <div id="${elemId}" style="position: absolute; right: 7.5rem; top: 0.6rem; z-index: 1000; width: 2.2rem; height: 2.2rem;">
  <img style="width: 100%; height: 100%; cursor: pointer; " src="data:image/png;base64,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" />
</div>
  `;

        document.getElementById(elemId).addEventListener("click", (ev) =>
        {
          displayShareLinkPopup( getUrlForQueryParamConfig (createQueryParamConfig()) );
        });
      })();

      const queryParamConfig = extractQueryParamConfigFromUrlBar();
      if (queryParamConfig)
      {
        setStateFromConfig(queryParamConfig);
      }
      else
      {
        // We call the function even if no config was passed - we need it to
        // perform WebGL feature detection and potentially turn off unsupported
        // functions. And now that we added the possibility to add default config
        // override, we call it with the override object.
        setStateFromConfig(defaultConfigOverride);
      }
    }

    const tryInterval = setInterval(() =>
    {
      // wait until the globals are defined
      if (window.app && window.store && window.limitbox)
      {
        clearInterval(tryInterval);
        init();
      }
    }, 50);
  })();
  
})();
