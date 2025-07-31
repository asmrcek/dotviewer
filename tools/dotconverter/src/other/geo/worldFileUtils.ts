import fse from "fs-extra";
import {WorldFileInfo} from "./types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Loads world file from the given path and parses it into A, D, B, E, C, F
 * coefficients.
 *
 * @see WorldFileInfo
 */
export function parseWorldFile (worldFilePath: string)
{
  if (!fse.pathExistsSync(worldFilePath))
  {
    return null;
  }

  let worldFileAsString: string;
  try
  {
    worldFileAsString = fse.readFileSync (worldFilePath, {encoding: "utf8"});
  }
  catch (err)
  {
    console.error(`Cannot read world file '${worldFilePath}'. Error: `, err);

    return null;
  }

  const tfwFileSplittedByLines: string[] = worldFileAsString.split(/\r?\n/);

  if (!tfwFileSplittedByLines)
  {
    console.error(`Cannot parse world file '${worldFilePath}', splitting by lines failed.`);

    return null;
  }

  if (tfwFileSplittedByLines.length < 6)
  {
    console.error(`Error while parsing world file '${worldFilePath}', it contains fewer than 6 lines.`);

    return null;
  }

  const A = Number (tfwFileSplittedByLines[0].trim());
  const D = Number (tfwFileSplittedByLines[1].trim());
  const B = Number (tfwFileSplittedByLines[2].trim());
  const E = Number (tfwFileSplittedByLines[3].trim());
  const C = Number (tfwFileSplittedByLines[4].trim());
  const F = Number (tfwFileSplittedByLines[5].trim());

  const worldFileInfo: WorldFileInfo =
    {
      A,
      D,
      B,
      E,
      C,
      F,
    };

  /////////////////////////////////////////////////
  // SAFETY CHECKS
  /////////////////////////////////////////////////

  // verify that all parsed coefficients are numbers
  const invalidKeys = [];
  Object.keys(worldFileInfo).filter (key =>
  {
    return isNaN (worldFileInfo[key]);
  });

  if (invalidKeys.length !== 0)
  {
    console.error(`Error while parsing world file '${worldFilePath}' - the following coefficients failed to parse (were parsed as NaN): ${invalidKeys.toString()}`);

    return null;
  }

  /////////////////////////////////////////////////

  return worldFileInfo;
}

/**
 * Loads TIFF world file at the given path and parses pixel size from it.
 */
export function readPixelSizeFromTfw (tfwFilePath: string): [number,number] | null
{
  const worldFileInfo = parseWorldFile (tfwFilePath);

  if (worldFileInfo)
  {
    return [
      worldFileInfo.A,
      worldFileInfo.E,
    ];
  }
  else
  {
    return null;
  }
}
