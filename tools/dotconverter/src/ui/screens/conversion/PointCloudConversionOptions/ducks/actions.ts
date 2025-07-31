import {
  COLUMN_FORMAT_CHANGE,
  INPUT_FILE_POINTCLOUD_CHANGE,
} from "./types";
import {createAction} from "typesafe-actions";
import {
  columnFormatSelector, inputFilePointCloudSelector,
} from "./selectors";

////////////////////////////////////////////////////////////////////////////////

export const changeInputFilePointCloud = createAction (INPUT_FILE_POINTCLOUD_CHANGE, resolve =>
{
  return (value: ReturnType<typeof inputFilePointCloudSelector>) => resolve(value);
});

export const changeColumnFormat = createAction (COLUMN_FORMAT_CHANGE, resolve =>
{
  return (value: ReturnType<typeof columnFormatSelector>) => resolve(value);
});

////////////////////////////////////////////////////////////////////////////////

const actions =
  {
    changeInputFilePointCloud,
    changeColumnFormat,
  };

export default actions;
