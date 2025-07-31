import electron, {shell} from "electron";
import {getElectronAppPath} from "../../../../../utils/ElectronUtils";
import path from "path";
//import archiver, {Archiver, ArchiverOptions} from "archiver";
//import archiverZipEncrypted from "archiver-zip-encrypted";
import fs from "fs";
import fse from "fs-extra";
import i18n from "../../translation/i18n";

//import klawSync from "klaw-sync";

////////////////////////////////////////////////////////////////////////////////

/**
 * For a path (which is considered to have root at your application root), returns
 * a correct absolute path that may be used for both unpackaged and packaged
 * versions of the app. Explanation below.
 *
 * @example
 *
 * Consider the following application structure for a compiled
 * Electron app, unpackaged:
 *
 * dotconverter_unpackaged_app/
 *   |- assets/
 *   |- extra_resource/
 *   |- styles/
 *   |- dotconverter.html
 *   |- main.js
 *   |- package.json
 *   |- renderer.js
 *
 * If the Electron app is packaged, the directory structure of the whole thing
 * will look rather like this:
 *
 * dotconverter_packaged_app/
 *   |- locales/
 *   |- resources/
 *     |- ...
 *     |- app/
 *       |- assets/
 *       |- extra_resource/
 *       |- styles/
 *       |- dotconverter.html
 *       |- main.js
 *       |- package.json
 *       |- renderer.js
 *   |- ...
 *   |- dotconverter.exe
 *   |- ...
 *
 * (the ... denote other files/directories not interesting for our example).
 *
 * If you run unpackaged app, your root is considered to be where
 * the dotconverter.html is, which is actually your app root. That's good. But
 * the problem is that when you run packaged app, your root is considered to be
 * where the EXE file (dotconverter.exe) is. This means that if you, for example,
 * create a file and save it to "./someDirectory/myFile.txt", the file will end
 * up in different locations for unpackaged and packaged apps!
 *
 * In unpackaged app: dotconverter_unpackaged_app/someDirectory/myFile.txt
 * In packaged app: dotconverter_packaged_app/someDirectory/myFile.txt
 *
 * But in case of packaged app, we would really wanted to have it in the
 * dotconverter_packaged_app/resources/app/someDirectory/myFile.txt instead!
 *
 * @param   pathFromAppRoot   e.g. "./someDirectory/myFile.txt"
 * @returns                   e.g. "C:/dotconverter_unpackaged_app/someDirectory/myFile.txt" for unpackaged app, "C:/dotconverter_packaged_app/resources/app/someDirectory/myFile.txt" for packaged app
 */
export function getAbsolutePathInElectronApp (pathFromAppRoot: string)
{
  const electronAppPath = getElectronAppPath (electron);

  const absolutePath: string = path.join (electronAppPath, pathFromAppRoot);

  return absolutePath;
}

/**
 * For e.g. ["a", "b", "a", "c"] input array, it produces ["a", "b", "c"].
 */
export function ensureUniqueElementsInArray<T> (arr: T[]): T[]
{
  return [...new Set(arr)];
}

/**
 * For e.g. ["x", "y", "z"] input array, it produces string "x, y, z".
 */
export function formatStringArrayForPrint (letters: string[]): string
{
  return letters.map ((letter: string) => `'${letter}'`).join (", ");
}

/**
 * Searches for the links in the given HTML element and makes it so that when
 * each such link is clicked, it will open in operating system's default broswer
 * and not inside our Electron app.
 *
 * @param elemWhereToSearchForLinkElements    we'll search for <a> link elements in this element
 */
export function makeLinksElementOpenInOsBrowser (elemWhereToSearchForLinkElements: HTMLElement)
{
  if (!elemWhereToSearchForLinkElements)
  {
    console.warn("No element where to search for links given.");

    return;
  }

  Array.from (elemWhereToSearchForLinkElements.querySelectorAll("a"))
       .filter ((link: HTMLAnchorElement) => /^http(s?):\/\//.test(link.href))
       .forEach ((link: HTMLAnchorElement) =>
       {
         if (!link.dataset.linkOpensInOsBrowser)
         {
           link.addEventListener ("click", (event) =>
           {
             event.preventDefault();

             shell.openExternal (link.href);
           });

           link.dataset.linkOpensInOsBrowser = "true";
         }
         else
         {
           // event listener was already assigned to this element
         }
       });
}

/**
 * Maximum number of characters that Electron app will display as document title.
 * Incidentally, this number is very similar to the maximum number of characters
 * allowed as path on Windows.
 */
export const ELECTRON_TITLE_MAX_CHARS_PATH_LIMIT = 255;

/**
 * Truncates given path to the given maximum number of characters, if necessary.
 *
 * @example
 * givenPath = "C:\projects\web\applications\app.html" (this string has 33 characters)
 * maxChars = 20
 * result will be "C:\projec...app.html"
 *
 * @param   givenPath   e.g. "C:\projects\web\applications\app.html"
 * @param   maxChars    e.g. 20 (but usually some high number like 260]
 * @returns             e.g. "C:\projec...app.html"
 */
export function truncatePathToMaxLength (givenPath: string, maxChars: number = ELECTRON_TITLE_MAX_CHARS_PATH_LIMIT)
{
  if (givenPath.length <= maxChars)
  {
    return givenPath;
  }
  else
  {
    const fileName = path.basename (givenPath);

    const ELLIPSIS_STRING = "...";

    const cntOfCharsToUseFromStartOfPath = maxChars - ELLIPSIS_STRING.length - fileName.length;

    const truncatedPath = givenPath.substr(0, cntOfCharsToUseFromStartOfPath) + ELLIPSIS_STRING + fileName;

    // if even the truncated path is too long (shouldn't happen in practice...)
    if (truncatedPath.length < maxChars)
    {
      console.warn("Truncation of path didn't end up very well - maximum chars number is probably too low.");

      const fileNameExtension = path.extname (fileName);

      return fileName.substr(0, maxChars - ELLIPSIS_STRING.length - fileNameExtension.length) + ELLIPSIS_STRING + fileNameExtension;
    }

    return truncatedPath;
  }
}

// function displayPathInDocumentTitle (prefixString: string, pathToDisplay: string)
// {
//   const availableCharsForPath = ELECTRON_TITLE_MAX_CHARS_PATH_LIMIT - prefixString.length;
//
//   return truncatePathToMaxLength (pathToDisplay, availableCharsForPath);
// }
