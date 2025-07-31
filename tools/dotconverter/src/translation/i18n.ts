/**
 * @see https://github.com/i18next/react-i18next/blob/master/example/react/src/i18n.js
 * @see https://react.i18next.com/getting-started
 */

////////////////////////////////////////////////////////////////////////////////

import i18n from "i18next";
//import Backend from 'i18next-xhr-backend';
//import LanguageDetector from 'i18next-browser-languagedetector';
import {initReactI18next} from "react-i18next";

import resources from "./resources";

////////////////////////////////////////////////////////////////////////////////

i18n
  .use(initReactI18next)
  // for all options read: https://www.i18next.com/overview/configuration-options
  .init({
    resources: resources,
    lng: "en",
    fallbackLng: "en",
    debug: true,

    interpolation: {
      escapeValue: false, // not needed for react as it escapes by default
    },
  });

export default i18n;
