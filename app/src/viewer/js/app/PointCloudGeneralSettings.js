
////////////////////////////////////////////////////////////////////////////////

/**
 * Object with (almost) constant(!) settings that revolve generally
 * about the point cloud.
 *
 * It mainly contains filenames and filepaths related constants.
 *
 * As for point cloud path:
 * - (currently it can be changed by passing a parameter into URL, see
 *   .runApplication()'; however, in production, we will get it in some other
 *   way
 * - the defined directory shall contain file whose name
 *   is POINTCLOUD_INFORMATION_FILENAME (e.g. "cloud.js"), and shall also
 *   contain folder "data/"; both the file and folder are outputs of the
 *   converter program
 * - the base (i.e. root) directory from which paths defined in this
 *   objects are resolved is the directory in which the HTML file located,
 *   i.e. the base directory is "app/"
 *
 * @typedef   {Object}  PointCloudGeneralSettings
 * @property  {string}  pointCloudPath                    path to the point cloud model which shall be loaded
 * @property  {string}  POINTCLOUD_INFORMATION_FILENAME   filename of the point cloud information file (outputted by converter)
 * @property  {string}  ASSETS_FOLDER                     path to the assets used by the 3D viewer (sprites etc.)
 * @property  {string}  SCENE_SETTINGS_FILENAME           filename of the serialized SettingsStore object with saved settings for the point cloud scene
 */

/**
 * @type {PointCloudGeneralSettings}
 */
const PointCloudGeneralSettings =
  {
    // ! when compiling the app for development, use this path
    pointCloudPath: "../examples/piskovna/",

    // ! when compiling the app for any other case (e.g. when compiling
    // for including into Desktop Converter Utility), use this path
    //
    //pointCloudPath: "pointcloud/",

    POINTCLOUD_INFORMATION_FILENAME: "cloud.js",

    ASSETS_FOLDER: "assets/viewer/",

    SCENE_SETTINGS_FILENAME: "settings.json",
  };

////////////////////////////////////////////////////////////////////////////////

export {PointCloudGeneralSettings};
