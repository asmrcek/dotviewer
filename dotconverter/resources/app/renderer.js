// This is a quick and dirty prototype of application that acts as an UI
// for the C++ converter program that converts point cloud from its
// native format (txt, ply, las, laz) to runtime format suitable for dotviewer.

////////////////////////////////////////////////////////////////////////////////

// This file is required by the index.html file and will
// be executed in the renderer process for that window.
// All of the Node.js APIs are available in this process.

const remote = require('electron').remote;
const {shell} = require('electron');
const fs = require('fs');
const copy = require('recursive-copy');
const rimraf = require('rimraf');
const path = require('path');

const app = remote.getGlobal('app');

////////////////////////////////////////////////////////////////////////////////

const columnFormatElement = document.getElementById("column-format");
const edlShadingOnElement = document.getElementById("shading-on");

const inputFileElement = document.getElementById("input-file");
const outputDirectoryElement = document.getElementById("output-directory");

const outputInstructionsElement = document.getElementById("dotviewer-output-instructions");
const serverUploadHelpElement = document.getElementById("server-upload-help");
const sharelinkGuideHelpElement = document.getElementById("sharelink-guide-help");

const conversionStatusElement = document.getElementById("conversion-status");

const dotviewerOutputDirFullPathElements = document.querySelectorAll(".dotviewer-output-dir--fullpath");
const dotviewerOutputDirOnlyElements = document.querySelectorAll(".dotviewer-output-dir--onlydir");

const sharelinkGuideImageLink = document.getElementById("sharelinkGuideImageLink");
const sharelinkGuideImage = document.getElementById("sharelinkGuideImage");

////////////////////////////////////////////////////////////////////////////////
// MISC
////////////////////////////////////////////////////////////////////////////////

// open image guide for sharelink if we click on an appropriate link
sharelinkGuideImageLink.addEventListener("click", function (event)
{
  event.preventDefault();
	
  if (sharelinkGuideImage.style.display === "block")
  {
    sharelinkGuideImage.style.display = "none";
  }
  else
  {
    sharelinkGuideImage.style.display = "block";
  }
});

////////////////////////////////////////////////////////////////////////////////

async function prepareConversion ({app, inputFileValue, outputDirectoryValue, columnFormatValue, edlShadingOn})
{
  // create the BAT file with settings for C++ converter program

  const converterProgramPath = `${app.getAppPath()}\\converter_program\\PotreeConverter_1.6_windows_x64\\PotreeConverter.exe`;

  let outputFormat;
  if (/\.las$/.test(inputFileValue))
  {
    outputFormat = "LAS";
  }
  else if (/\.laz$/.test(inputFileValue))
  {
    outputFormat = "LAZ";
  }
  else
  {
    outputFormat = "BINARY";
  }

  let pointCloudFileNameWithoutSuffix;
  try
  {
    pointCloudFileNameWithoutSuffix = path.parse (inputFileValue).name;
  }
  catch (err)
  {
    console.error("Cannot find out name of the point cloud file. Will use generated name.");

    pointCloudFileNameWithoutSuffix = `pointcloud_${Date.now()}`;
  }

  const outputDirectoryForDotviewerApp = `${outputDirectoryValue}\\${pointCloudFileNameWithoutSuffix}\\`;

  const outputDirectoryForPointCloudDataValue = `${outputDirectoryForDotviewerApp}pointcloud\\`;

  const batFileContent = `
${converterProgramPath} ${inputFileValue} -o ${outputDirectoryForPointCloudDataValue} -f ${columnFormatValue} --output-format ${outputFormat} --overwrite
@pause
      `;

  let batFilePath = app.getAppPath() + "\\bat_files\\conversion_" + Date.now() + ".bat";
  try
  {
    // console.log("batFilePath: ", batFilePath);
    // console.log("batFileContent: ", batFileContent);

    conversionStatusElement.textContent = "... generating BAT file for converter program";
    fs.writeFileSync(batFilePath, batFileContent);
  }
  catch (err)
  {
    conversionStatusElement.textContent = "error has occurred";

    console.error(err);

    alert ("Error while executing conversion (cannot save BAT file).");

    return;
  }

  const dotviewerAppTemplatesPath = `${app.getAppPath()}\\dotviewer_app_stub\\`;

  // note: we no longer need to prepare 2 versions of app - one with EDL, one without,
  // there's just one (but we need to adjust its HTML after copying if the
  // EDL is turned on)

  //const dotviewerAppTemplateEdlOn = `${dotviewerAppTemplatesPath}edl_on`;
  //const dotviewerAppTemplateEdlOff = `${dotviewerAppTemplatesPath}edl_off`;

  // console.log("dotviewerAppTemplateEdlOn: ", dotviewerAppTemplateEdlOn);
  // console.log("dotviewerAppTemplateEdlOff: ", dotviewerAppTemplateEdlOff);
  // console.log("outputDirectoryValue: ", outputDirectoryValue);

  try
  {
    conversionStatusElement.textContent = "... cleaning output directory";

    rimraf.sync (outputDirectoryForDotviewerApp);
  }
  catch (err)
  {
    console.error("Cannot clean (i.e. delete, prepare for writing) output directory. Error: ", err);
  }

  try
  {
    conversionStatusElement.textContent = "... copying dotviewer application to output directory";

    await copy (dotviewerAppTemplatesPath, outputDirectoryForDotviewerApp);

    if (edlShadingOn)
    {
      // if EDL shading is on, we have to adjust copied app HTML - set a flag
      // in the HTML which specifies whether EDL is on or off

      const APP_HTML_FILE_PATH = path.join(outputDirectoryForDotviewerApp, "dotviewer.html");

      fs.readFile(APP_HTML_FILE_PATH, {encoding: "utf8"}, (err, data) =>
      {
        if (err)
        {
          throw new Error("Unable to open app HTML for adjusting.");
        }

        let htmlContent = data;

        const SEARCH_TOKEN_WITH_EDL_FLAG = "window.dotconverter_edl_turned_on = false;";

        if (!htmlContent.includes(SEARCH_TOKEN_WITH_EDL_FLAG))
        {
          throw new Error(`HTML with app does not contain search token for switching EDL on.`);
        }

        htmlContent = htmlContent.replace(SEARCH_TOKEN_WITH_EDL_FLAG, "window.dotconverter_edl_turned_on = true;");

        fs.writeFile(APP_HTML_FILE_PATH, htmlContent, {encoding: "utf8"}, (err) =>
        {
          if (err)
          {
            throw new Error("Unable to adjust app HTML.");
          }
        });
      });
    }
  }
  catch (err)
  {
    console.error(err);

    conversionStatusElement.textContent = "error has occurred";

    alert("Error while copying dotviewer application.");

    if (!confirm(`There was an error during copying of the dotviewer application. This means that you won't be able to just copy the whole output directory and upload to the server. However, you CAN proceed with the point cloud conversion; the only problem would be that you will need to manually compose it with the dotviewer. Do you wish to proceed with the conversion?`))
    {
      return;
    }
  }

  dotviewerOutputDirFullPathElements.forEach (elem => elem.textContent = outputDirectoryForDotviewerApp);
  dotviewerOutputDirOnlyElements.forEach (elem => elem.textContent = pointCloudFileNameWithoutSuffix);

  outputInstructionsElement.style.display = "block";
  serverUploadHelpElement.style.display = "block";
  sharelinkGuideHelpElement.style.display = "block";

  conversionStatusElement.textContent = "... launched converter program, please see the opened command line window for progress or possible errors";



  // execute the BAT file and thus the whole conversion
  shell.openItem (batFilePath);
}

function validateInput (app)
{
  let validation = true;

  // xyz must be present in the column format somewhere
  const columnFormatValue = columnFormatElement.value;
  if (!columnFormatValue.includes("xyz"))
  {
    alert("Cannot proceed with the conversion: The column format doesn't contain position (xyz), which isn't allowed. Please specify which columns represent position.");
    return;
  }

  // validate input file
  const inputFileValue = inputFileElement.value;
  if (!inputFileValue)
  {
    alert("Cannot proceed with the conversion: Input point cloud file isn't specified. Please specify it and try again.");
    return;
  }

  // validate output directory
  const outputDirectoryValue = outputDirectoryElement.value;
  if (!outputDirectoryValue)
  {
    alert("Cannot proceed with the conversion: Output directory isn't specified. Please specify it and try again.");
    return;
  }

  // warn if EDL is off and rgb is not present in the column format
  const edlShadingOn = edlShadingOnElement.checked;
  if (!columnFormatValue.includes("rgb") && !edlShadingOn)
  {
    validation = confirm("The column format doesn't contain color (rgb) and EDL shading is off - in that case, the point cloud will be entirely white. " +
      "Are you sure you want to proceed with the conversion?");
  }

  if (validation)
  {
    prepareConversion({app, inputFileValue, outputDirectoryValue, columnFormatValue, edlShadingOn});
  }
}

////////////////////////////////////////////////////////////////////////////////
// INPUT/OUTPUT DIRECTORIES SELECTION
////////////////////////////////////////////////////////////////////////////////

//Adding an event listener to an html button which will send open-file-dialog to the main process
const ipc = require('electron').ipcRenderer;

document.getElementById('select-input-file').addEventListener('click', function (event) {
  ipc.send('open-file-dialog');
});

document.getElementById('select-output-directory').addEventListener('click', function (event) {
  ipc.send('open-directory-dialog');
});

//Getting back the information after selecting the file
ipc.on('selected-file', function (event, selectedPath) {

  // note: it seems that selectedPath is actually an array, so watch out...
  // strangely enough, it gets written to .value "correctly", i.e. its first
  // and only element is written here

//do what you want with the path/file selected, for example:
  document.getElementById('input-file').value = `${selectedPath}`;

  const format = path.extname (selectedPath[0]);

  // we don't need to specify column format for LAS and LAZ files
  if ((format === ".las") || (format === ".laz"))
  {
    document.getElementById("column-format-section").style.display = "none";
  }
  else
  {
    document.getElementById("column-format-section").style.display = "block";
  }
});

ipc.on('selected-directory', function (event, selectedPath) {
  document.getElementById('output-directory').value = `${selectedPath}`;
});

////////////////////////////////////////////////////////////////////////////////
// EVENT LISTENERS
////////////////////////////////////////////////////////////////////////////////

document.getElementById("column-format-help-trigger").addEventListener("click", event =>
{
  document.getElementById("column-format-help").style.display = "block";
});

document.getElementById("column-format-examples-trigger").addEventListener("click", event =>
{
  document.getElementById("column-format-examples").style.display = "block";
});

[...document.querySelectorAll("a")].filter(elem => elem.href).forEach(elem => elem.addEventListener ("click", event =>
{
  event.preventDefault();
  shell.openExternal(elem.href);
}));

document.getElementById("convert").addEventListener("click", (event) =>
{
  validateInput(app);
});
