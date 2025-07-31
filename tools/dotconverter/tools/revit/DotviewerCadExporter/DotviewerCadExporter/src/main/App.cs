#region Namespaces
using System;
using System.Collections.Generic;
using Autodesk.Revit.ApplicationServices;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using System.Windows.Media.Imaging;
using System.IO;
#endregion

namespace DotviewerCadExporter
{
    class App : IExternalApplication
    {
        public Result OnStartup(UIControlledApplication a)
        {
            // ---------------------------------------------------------------
            // ADD-IN UI CONSTRUCTION
            // ---------------------------------------------------------------

            String addinTabNameInRevitMenu = "Dotviewer";
            a.CreateRibbonTab(addinTabNameInRevitMenu);

            string thisPath = System.Reflection.Assembly.GetExecutingAssembly().Location;

            // ---------------------------------
            // CAD EXPORT
            // ---------------------------------

            Autodesk.Revit.UI.RibbonPanel ribbonPanelCad = a.CreateRibbonPanel(addinTabNameInRevitMenu, "CAD");

            PushButtonData exportCadButtonData = new PushButtonData("export_cad_file", "Export CAD file", thisPath, "DotviewerCadExporter.Command");
            exportCadButtonData.AvailabilityClassName = "DotviewerCadExporter.Availability";

            PushButton exportCadButton = ribbonPanelCad.AddItem(exportCadButtonData) as PushButton;
            exportCadButton.ToolTip = "Exports CAD file (DWG/DXF) into file which may be imported into Dotconverter (Dotconverter can then convert this file into the runtime format that can be visualized in Dotviewer)";
            exportCadButton.LargeImage = PngImageSource("DotviewerCadExporter.Resources.icon-dotviewer-revit-addin-32x32.png");

            // ---------------------------------
            // ABOUT
            // ---------------------------------

            Autodesk.Revit.UI.RibbonPanel ribbonPanelAbout = a.CreateRibbonPanel(addinTabNameInRevitMenu, "About");

            PushButtonData versionButtonData = new PushButtonData("about", "Version", thisPath, "DotviewerCadExporter.VersionCommand");
            versionButtonData.AvailabilityClassName = "DotviewerCadExporter.Availability";

            PushButton versionButton = ribbonPanelAbout.AddItem(versionButtonData) as PushButton;
            versionButton.ToolTip = "Displays the add-in version";
            versionButton.LargeImage = PngImageSource("DotviewerCadExporter.Resources.icon-info-32x32.png");

            // ---------------------------------

            return Result.Succeeded;
        }

        public Result OnShutdown(UIControlledApplication a)
        {
            return Result.Succeeded;
        }

        /// <summary>
        /// Retrieves PNG from resources as ImageSource object which can then be used for UI button image.
        /// </summary>
        /// <param name="embeddedPath">Path to PNG in assembly resource</param>
        /// <returns></returns>
        private System.Windows.Media.ImageSource PngImageSource(string embeddedPath)
        {
            Stream stream = this.GetType().Assembly.GetManifestResourceStream(embeddedPath);
            var decoder = new System.Windows.Media.Imaging.PngBitmapDecoder(stream, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.Default);

            return decoder.Frames[0];
        }
    }

    /// <summary>
    /// Having this class and returning true from it allows our add-in button 
    /// to be active in zero-document state (i.e. no document opened in Revit).
    /// </summary>
    public class Availability : IExternalCommandAvailability
    {
        public bool IsCommandAvailable(
          UIApplication a,
          CategorySet b)
        {
            return true;
        }
    }
}
