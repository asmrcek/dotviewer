import {DotconverterState} from "../../../../store/state/types";
import {SliceSelector} from "../../../../store/types";
import {PointCloudConversionOptionsStateSlice} from "./types";

////////////////////////////////////////////////////////////////////////////////

type state = DotconverterState;
type slice = PointCloudConversionOptionsStateSlice;

export const inputFilePointCloudSelector: SliceSelector<state, slice, "inputFilePointCloud"> = (state) => state.conversion.pointCloudConversionOptions.inputFilePointCloud;
export const columnFormatSelector: SliceSelector<state, slice, "columnFormat"> = (state) => state.conversion.pointCloudConversionOptions.columnFormat;

export default
{
  inputFilePointCloudSelector,
  columnFormatSelector,
};
