import {DotconverterState} from "../../../../store/state/types";

////////////////////////////////////////////////////////////////////////////////

export const INPUT_FILE_POINTCLOUD_CHANGE = "INPUT_FILE_POINTCLOUD_CHANGE";
export const COLUMN_FORMAT_CHANGE = "COLUMN_FORMAT_CHANGE";

export type PointCloudConversionOptionsStateSlice = DotconverterState["conversion"]["pointCloudConversionOptions"];
