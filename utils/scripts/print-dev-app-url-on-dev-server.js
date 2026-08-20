import fse from "fs-extra";

// (Note that port number and paths are hardcoded.)

// must match the port in NPM script used for launching the dev server
const DEV_SERVER_URL =`http://127.0.0.1:8090`;

// be careful if the paths ever change
const APP_DEV_BUILD_PATH_FROM_ROOT = `build/dotviewer_standard/dotviewer.html`;
const APP_PRODUCTION_BUILD_PATH_FROM_ROOT = `dist/dotviewer_standard/dotviewer.html`;

const devBuildPathOnDevServer = new URL(APP_DEV_BUILD_PATH_FROM_ROOT, DEV_SERVER_URL);
const productionBuildPathOnDevServer = new URL(APP_PRODUCTION_BUILD_PATH_FROM_ROOT, DEV_SERVER_URL);

const appDevBuildExists = fse.existsSync(APP_DEV_BUILD_PATH_FROM_ROOT);
const appProductionBuildExists = fse.existsSync(APP_PRODUCTION_BUILD_PATH_FROM_ROOT);

if (!appDevBuildExists && !appProductionBuildExists)
{
  console.error("It seems like there's currently no development or production build of the app available. Maybe you forgot to build the app?");
  console.error(`Note: Apps were expected to be found either in '${APP_DEV_BUILD_PATH_FROM_ROOT}' or '${APP_PRODUCTION_BUILD_PATH_FROM_ROOT}'.`);
  console.error("");

  process.exit(1);
}

{
  console.log(`(!) The development build of app is available at: ${devBuildPathOnDevServer}`);

  if (!appDevBuildExists)
  {
    console.error("It seems like there's currently no development build available. Maybe you forgot to build the app for development?");
  }
}

console.log("");

{
  console.log(`The production build of app is available at: ${productionBuildPathOnDevServer}`);

  if (!appProductionBuildExists)
  {
    console.error("It seems like there's currently no production build available. Maybe you forgot to build the app for production?");
  }
}

console.log("");
