import {ConversionScreen} from "../../screens/conversion/ConversionScreen";

////////////////////////////////////////////////////////////////////////////////

/**
 * List of our application's routes ("screens"). For use with react-router.
 */
export const routes =
  {
    conversion:
      {
        path: "/conversion",
        //component: ConversionScreen,
      },

    settings:
      {
        path: "/settings",
        //component: ViewerPreviewScreen,
      },

    upload:
      {
        path: "/upload",
        //component: UploadScreen,
      },

    webAppPreview:
      {
        path: "/web-app-preview",
      },

    help:
      {
        path: "/help",
        //component: HelpScreen,
      },
  };

/**
 * Specifies the default (initial) route of our app.
 */
export const initialRoute =
  {
    path: "/",

    // the initial route (screen) we want is the conversion screen
    routePath: routes.conversion.path,
    component: ConversionScreen,
  };
