/**
 * This is a one-time script to be executed from command line that creates
 * an ICO icon file. It's actually wrapper around icongen package, and it uses
 * our internal .generateIcon() function.
 *
 * The script does NOT have a CLI - if you want to generate an icon, modify
 * the parameters right here in the script.
 *
 * Usage:
 * In cmd, invoke via ts-node command, i.e. go to the directory with this script
 * and execute:
 *
 * ts-node generate_icon_script
 */

////////////////////////////////////////////////////////////////////////////////

import {generateIcon} from "./ElectronPackaging";
import path from "path";

////////////////////////////////////////////////////////////////////////////////

const imageToGenerateIconFrom = "C:\\projects\\web\\job\\dotviewer\\application\\browser\\app\\assets\\icons\\dotviewer_revit_addin_icon.svg";
const _imageBaseName = path.parse (imageToGenerateIconFrom).name;
const iconOutputDir = path.join ("./", _imageBaseName);
const iconBaseFilename = _imageBaseName;

generateIcon ({
  imageToGenerateIconFrom: imageToGenerateIconFrom,
  iconOutputDir: iconOutputDir,
  iconBaseFilename: iconBaseFilename,
}).then (res =>
{
  console.log("Icon generation script has finished! Returned result: ", res);
}).catch (err =>
{
  console.error (err);
});
