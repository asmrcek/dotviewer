
/**
 * Sanitization of a filepath. Make paths defined as "some/data/directory"
 * work as well by adding the last "/", since it
 * should be "some/data/directory/".
 *
 * @returns url in format "some/data/directory/"
 */
export function ensureCorrectDirectoryFilepathFormat (path: string)
{
  if (!path)
  {
    console.error();
    throw new Error("no path given");
  }

  let pathInVerifiedFormat = path.trim ();

  // last slash missing? add it
  if (pathInVerifiedFormat.charAt (pathInVerifiedFormat.length - 1) !== "/")
  {
    pathInVerifiedFormat += "/";
  }

  return pathInVerifiedFormat;
}

/**
 * Checks if given string could be a filepath.
 *
 * @returns                   TRUE if the string is a filepath
 */
export function isStringFilePath (stringToCheck: string)
{
  // if string contains a dot and at least one character before and after
  // the dot (spaces are not allowed), we consider it a filepath
  // (e.g. "x.s", "yeah.js", "ab.c", "x.fa", "max.vs" are OK,
  // but ".js", "some.", ".", "hey you", "fuaark. js" are NOT ok)
  return ( /^\S*[.]\S+$/.test (stringToCheck) );
}

/**
 * Interpolates variables in a given string.
 *
 * Note - why this method?:
 * Unfortunately, we cannot use ES6 template literals when a string that
 * we want to interpolate is stored as a string itself, i.e. we can't do
 * something like:
 *
 * const name = "Tonda";
 * const strToInterpolate = "Hi ${name}!";
 *
 * alert(`${strToInterpolate}`);
 *
 * And because our UI strings often need to be interpolate, we have to use
 * this method.
 *
 * @param   str                   interpolated string, e.g. "My name is ${name}"
 * @param   [interpolationInfo]   object with info about interpolated variables, e.g. {name: "Tonda"}
 * @param   [matchingRegexp]      regular expression used to identify interpolated variables; if omitted, the default one will be used
 */
export function interpolateString (str: string, interpolationInfo: {[interpolatedVariableName: string]: string | number} = {}, matchingRegexp: RegExp = DEFAULT_STRING_INTERPOLATION_MATCHING_REGEXP)
{
  // Example:
  // matchingRegexp = /{([^{}]*)}/g   (that's the default one)
  // str = 'My name is {name}, I'm {age} years old, and I'm a {gender}.'
  // interpolationInfo = {name: "Tonda", age: "28"}
  // ->
  // match = it will be "{name}", "{age}", "{gender}"
  // key = it will be "name", "age", "gender"
  // will return: "My name is Tonda, I'm 28 years old, and I'm a {gender}."

  // @ts-ignore
  return str.replace (/{([^{}]*)}/g, (match, key) =>
  {
    const interpolated = interpolationInfo[key];

    // if the interpolated value for the key resolved to string or number,
    // replace it. Otherwise, leave the original match in the string
    return (typeof interpolated === "string") || (typeof interpolated === "number") ? interpolated : match;
  });
}

export const DEFAULT_STRING_INTERPOLATION_MATCHING_REGEXP = /{([^{}]*)}/g;
