

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility functions that revolve around string manipulation.
 *
 * @namespace
 */
var StringUtils =
  {
    /**
     * Sanitization of a filepath. Make paths defined as "some/data/directory"
     * work as well by adding the last "/", since it
     * should be "some/data/directory/".
     *
     * @param   {string}  path
     * @returns {string}        url in format "some/data/directory/"
     */
    ensureCorrectDirectoryFilepathFormat (path)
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
    },

    /**
     * Checks if given string could be a filepath.
     *
     * @param   {string}  stringToCheck   string to check
     * @returns {boolean}                 TRUE if the string is a filepath
     */
    isStringFilePath (stringToCheck)
    {
      // if string contains a dot and at least one character before and after
      // the dot (spaces are not allowed), we consider it a filepath
      // (e.g. "x.s", "yeah.js", "ab.c", "x.fa", "max.vs" are OK,
      // but ".js", "some.", ".", "hey you", "fuaark. js" are NOT ok)
      return ( /^\S*[.]\S+$/.test (stringToCheck) );
    },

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
     * @param   {string}                        str                   interpolated string, e.g. "My name is ${name}"
     * @param   {Object.<string,string|number>} [interpolationInfo]   object with info about interpolated variables, e.g. {name: "Tonda"}
     * @param   {RegExp}                        [matchingRegexp]      regular expression used to identify interpolated variables; if omitted, the default one will be used
     * @returns {string}
     */
    interpolateString (str, interpolationInfo = {}, matchingRegexp = StringUtils.DEFAULT_STRING_INTERPOLATION_MATCHING_REGEXP,)
    {
      // Example:
      // matchingRegexp = /{([^{}]*)}/g   (that's the default one)
      // str = 'My name is {name}, I'm {age} years old, and I'm a {gender}.'
      // interpolationInfo = {name: "Tonda", age: "28"}
      // ->
      // match = it will be "{name}", "{age}", "{gender}"
      // key = it will be "name", "age", "gender"
      // will return: "My name is Tonda, I'm 28 years old, and I'm a {gender}."

      return str.replace (/{([^{}]*)}/g, (match, key) =>
      {
        const interpolated = interpolationInfo[key];

        // if the interpolated value for the key resolved to string or number,
        // replace it. Otherwise, leave the original match in the string
        return (typeof interpolated === "string") || (typeof interpolated === "number") ? interpolated : match;
      });
    },

    DEFAULT_STRING_INTERPOLATION_MATCHING_REGEXP: /{([^{}]*)}/g,
  };

export {StringUtils};