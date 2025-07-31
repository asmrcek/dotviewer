import {DotconverterState} from "../../../../store/state/types";
import {SliceSelector} from "../../../../store/types";
import {WebAppPreviewOptionsStateSlice} from "./types";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = WebAppPreviewOptionsStateSlice;

export const nameWebAppPreviewSelector: SliceSelector<state, slice, "nameWebAppPreview"> = (state) => state.webAppPreview.webAppPreviewOptions.nameWebAppPreview;
export const inputFileWebAppPreviewSelector: SliceSelector<state, slice, "inputFileWebAppPreview"> = (state) => state.webAppPreview.webAppPreviewOptions.inputFileWebAppPreview;

export const previousRoutePathWebAppPreviewSelector: SliceSelector<state, slice, "previousRoutePathWebAppPreview"> = (state) => state.webAppPreview.webAppPreviewOptions.previousRoutePathWebAppPreview;
export const openPreviewImmediatelySelector: SliceSelector<state, slice, "openPreviewImmediately"> = (state) => state.webAppPreview.webAppPreviewOptions.openPreviewImmediately;


export default
{
  nameWebAppPreviewSelector,
  inputFileWebAppPreviewSelector,
  previousRoutePathWebAppPreviewSelector,
  openPreviewImmediatelySelector,
};
