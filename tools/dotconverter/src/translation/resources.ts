import common_en from "./locales/en/common";
import common_cz from "./locales/cz/common";

// Note: Example of translating the app (bootstrapping with HOC, using translations)
// can be found in ConversionControl.tsx

// Note 2: to change language at runtime, in render(), do:
// const {t, i18n} = this.props;
// ... and then you can call i18n.changeLanguage("cz") or something

/**
 * Combines all translation resources into a single object.
 * The object which can be passed into i18n.init() function.
 *
 * @see https://react.i18next.com/getting-started#basic-sample
 *
 * @example
 * i18n.init ({
 *   ... some other stuff like .lng, .fallbackLng etc.
 *
 *   resources: resources,
 * });
 */
const resources =
  {
    en:
      {
        common: common_en,
      },

    cz:
      {
        common: common_cz,
      },
  };

// Note: if you need to remove some keys, e.g. because they won't be needed for
// a particular application build, you can include a preprocessor block here
// where you remove them directly from the resources object, and it will happen
// at compilation time. Example:

/*
/// @if __PREPROC__KILL_COMMON_FROM_TRANSLATION
delete resources.en.common;
delete resources.cz.common;
/// @endif

// Note: replace @ with #, we had to write @ instead otherwise webpack would
// treat this example as real preproc block.

// The __PREPROC__KILL_COMMON_FROM_TRANSLATION must be correctly initialized in your
// webpack config, i.e. in the options object passed into ifdef-loader:

// (in webpack config file):

... start of webpack config, not related to our case now ...

// hardcoded true, but usually obtained from passed CLI variable or something,
// e.g. obtained from env.killCommon (when webpack is executed via command
// like "webpack --mode development --env.killCommon=true")
const killCommon = true;

const config =
{
  ... target, resolve, plugins etc.

  module:
  {
    rules:
    [
      // ... other loaders ...

      {
        loader: "ifdef-loader",
        options: {
          __PREPROC__KILL_COMMON_FROM_TRANSLATION: true,
        },
      },
    ]
  }
};

... the rest of webpack config ...

// (end of webpack config file)

// Obviously you can do whatever you want in the preprocessor block, for example
// you can define a "blacklist" of namespaces and/or keys and iterate through
// the .resources object and remove them.
 */

export default resources;
