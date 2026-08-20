import {
  updateDotconverterAppStubWithCurrentlyCompiledProductionVersion
} from "../compilation-utils.js";

updateDotconverterAppStubWithCurrentlyCompiledProductionVersion({
  pathToFolderWithCompiledProductionVersion: "dist/dotviewer_standard",
  pathToFolderWithAppStubInDotconverter: "dotconverter/resources/app/dotviewer_app_stub"
}).then(() =>
{
  console.log("App in Dotconverter updated successfully!");
}).catch(err =>
{
  console.error(err);

  process.exit(1);
});
