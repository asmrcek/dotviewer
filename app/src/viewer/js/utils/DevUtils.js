import {DebugText} from "../other/DebugText.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Contains various helper methods that aid in development.
 *
 * @namespace
 */
var DevUtils =
  {
    /**
     * Displays info about progress of octree nodes load.
     *
     * @param {number} nodeLoadCoefficient    number that indicates how much of nodes that should be visible are actually visible; between [0,1], 0.5 means 50%, 1 means 100% etc.
     */
    displayProgressInfoForNodeLoading (nodeLoadCoefficient)
    {
      DebugText.print (`LOADING: ${parseInt (nodeLoadCoefficient * 100)}%`, "progressBar",
        {
          position: "absolute",
          left: "48%",
          top: "95%",

          fontFamily: "Verdana",
          fontSize: "16px",

          color: "white",
          backgroundColor: "navy",
        });

      if (nodeLoadCoefficient >= 1)
      {
        // delay hiding a little bit so we can see 100% loaded text
        setTimeout (() =>
        {
          DebugText.getInstanceById ("progressBar").hide();
        }, 500);
      }
      else
      {
        DebugText.getInstanceById ("progressBar").show();
      }
    },

    testFunc()
    {
      console.log("test func from dev utils. Dev utils id: ", DevUtils.id);
    },

    id: Date.now(),
  };

export {DevUtils};