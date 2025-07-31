import path from "path";

////////////////////////////////////////////////////////////////////////////////

/**
 * Ensures that given file name (actually, it's a file path) has only specified
 * extensions.
 *
 * The comparison of extensions is not case-sensitive, i.e. "LAS" is treated as
 * equal to "las" and so on.
 *
 * @param   filePath            e.g. "C:/myProjects/cloud.txt", "D:\models\factory.las"
 * @param   allowedExtensions   array of allowed file formats (extensions) - e.g. ["txt", "las"], can be also a single format - e.g. "txt"
 * @returns                     TRUE if file has allowed file format
 */
export function validateFilePathForExtension (filePath: string, allowedExtensions: string | string[])
{
  if (!Array.isArray (allowedExtensions))
  {
    allowedExtensions = [allowedExtensions];
  }

  // for path like "C:\projects\file.txt", it will return ".txt"
  const fileExtension = path.extname (filePath).toLowerCase();

  const hasAllowedExtension: boolean = allowedExtensions.some (allowedExtension => fileExtension === `.${allowedExtension.toLowerCase()}`);

  return hasAllowedExtension;
}

/**
 * Validates the given string whether it's "safe" or not. We consider it safe if
 * it may be used as a name for the variable in the code.
 *
 * @param name    name to be validated
 */
export function validateForSafeName (name: string)
{
  const validationResult: boolean = /^[a-zA-Z_][a-zA-Z_0-9]*$/g.test (name);

  return validationResult;

}
