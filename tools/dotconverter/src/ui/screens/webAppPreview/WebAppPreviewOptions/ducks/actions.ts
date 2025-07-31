import {
  INPUT_FILE_WEB_APP_PREVIEW_CHANGE,
  NAME_WEB_APP_PREVIEW_CHANGE,
  OPEN_PREVIEW_IMMEDIATELY_CHANGE, PREVIOUS_ROUTE_PATH_WEB_APP_PREVIEW_CHANGE,
} from "./types";
import {createAction} from "typesafe-actions";
import {
  inputFileWebAppPreviewSelector,
  nameWebAppPreviewSelector, openPreviewImmediatelySelector,
  previousRoutePathWebAppPreviewSelector,
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

export const changeNameWebAppPreview = createAction (NAME_WEB_APP_PREVIEW_CHANGE, resolve =>
{
  return (value: ReturnType<typeof nameWebAppPreviewSelector>) => resolve(value);
});

export const changeInputFileWebAppPreview = createAction (INPUT_FILE_WEB_APP_PREVIEW_CHANGE, resolve =>
{
  return (value: ReturnType<typeof inputFileWebAppPreviewSelector>) => resolve(value);
});

export const changePreviousRoutePathWebAppPreview = createAction (PREVIOUS_ROUTE_PATH_WEB_APP_PREVIEW_CHANGE, resolve =>
{
  return (value: ReturnType<typeof previousRoutePathWebAppPreviewSelector>) => resolve(value);
});

export const changeOpenPreviewImmediately = createAction (OPEN_PREVIEW_IMMEDIATELY_CHANGE, resolve =>
{
  return (value: ReturnType<typeof openPreviewImmediatelySelector>) => resolve(value);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeNameWebAppPreview,
    changeInputFileWebAppPreview,
    changePreviousRoutePathWebAppPreview,
    changeOpenPreviewImmediately,
  };

export default actions;
