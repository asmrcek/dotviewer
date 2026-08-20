import fse from "fs-extra";
import path from "path";

/**
 * Updates Dotviewer application bundled along Dotconverter.
 *
 * @param opts
 * @param {string} opts.pathToFolderWithCompiledProductionVersion e.g. `"dist/dotviewer_standard"`
 * @param {string} opts.pathToFolderWithAppStubInDotconverter e.g. `"dotconverter/resources/app/dotviewer_app_stub"`
 */
export async function updateDotconverterAppStubWithCurrentlyCompiledProductionVersion(
  opts
)
{
  const {pathToFolderWithCompiledProductionVersion, pathToFolderWithAppStubInDotconverter} = opts;

  if (!opts || !pathToFolderWithCompiledProductionVersion || !pathToFolderWithAppStubInDotconverter)
  {
    throw new Error(`Cannot update Dotconverter with new app - path info not given.`);
  }

  if (!fse.existsSync(pathToFolderWithCompiledProductionVersion))
  {
    throw new Error(`Cannot update Dotconverter with new app - folder with compiled production app ('${pathToFolderWithCompiledProductionVersion}') doesn't seem to exist. Maybe you forgot to compile the app for production?`);
  }

  // e.g. "dotconverter/resources/app"
  const dotconverterAppRootDir = path.dirname(pathToFolderWithAppStubInDotconverter);

  if (!fse.existsSync(dotconverterAppRootDir))
  {
    throw new Error(`Cannot update Dotconverter with new app (trying to copy into '${pathToFolderWithAppStubInDotconverter}') - folder with Dotconverter ('${dotconverterAppRootDir}') doesn't seem to exist. Maybe the location of Dotconverter was changed?`);
  }

  try
  {
    await fse.remove(pathToFolderWithAppStubInDotconverter);
    await fse.ensureDir(pathToFolderWithAppStubInDotconverter);
  }
  catch (err)
  {
    console.error(err);

    throw new Error(`Cannot update Dotconverter with new app - failed to remove old app from '${pathToFolderWithCompiledProductionVersion}' to '${pathToFolderWithAppStubInDotconverter}'.`);
  }

  try
  {
    await fse.copy(pathToFolderWithCompiledProductionVersion, pathToFolderWithAppStubInDotconverter);
  }
  catch (err)
  {
    console.error(err);

    throw new Error(`Cannot update Dotconverter with new app - failed to copy app from '${pathToFolderWithCompiledProductionVersion}' to '${pathToFolderWithAppStubInDotconverter}'.`);
  }
}
