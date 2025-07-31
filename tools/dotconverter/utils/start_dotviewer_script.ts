import {openWebPage} from "../../../utils/WebUtils";
import path from "path";

// (root in this path is the Dotconverter project root!)
const pathToDotviewerRoot = "../../../"; // TODO change to "../../"

openWebPage ({
  //serverRoot: "C:/projects/web/job/dotviewer/",

  //addressToUse: "127.0.0.2",

  // FIXME we should move pointclouds and stuff to dotviewer root and add them to gitignore
  serverRoot: path.join (pathToDotviewerRoot, "../../"),
  //pathToHtml: "C:/projects/web/job/dotviewer/application/browser/test.html",

  // TODO build/ and dotviewer.html should be grabbed from variables
  //pathToHtml: path.join (pathToDotviewerRoot, "build/dotviewer.html"),

  pathToHtml: path.join (pathToDotviewerRoot, "./test.html"),

  urlQueryParams:
    {
      kokot: "jsem fakt kokot",
      delkaKokotaCentimetry: 19,
      pathToKokot: "../../velkyKokot.json",
    },
});