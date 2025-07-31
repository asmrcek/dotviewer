import {WEB_APP_PREVIEW_INPUTS_VALID_CHANGE,
} from "./types";

import {createAction} from "typesafe-actions";
import {webAppPreviewInputsValidSelector} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

export const changeWebAppPreviewInputsValid = createAction (WEB_APP_PREVIEW_INPUTS_VALID_CHANGE, resolve =>
{
  return (value: ReturnType<typeof webAppPreviewInputsValidSelector>) => resolve(value);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeWebAppPreviewInputsValid,
  };

export default actions;
