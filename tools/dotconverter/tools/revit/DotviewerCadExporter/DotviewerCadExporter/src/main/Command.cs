#region Namespaces
using System;
using System.Collections.Generic;
using System.Diagnostics;
using Autodesk.Revit.ApplicationServices;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using Autodesk.Revit.UI.Selection;
using System.Reflection;

using System.IO;
using ICSharpCode.SharpZipLib.Core;
using ICSharpCode.SharpZipLib.Zip;
#endregion

namespace DotviewerCadExporter
{
    /// <summary>
    /// The main command of the add-in which launches CAD export form.
    /// </summary>
    [Transaction(TransactionMode.Manual)]
    [Regeneration(RegenerationOption.Manual)]
    public class Command : IExternalCommand
    {
        public Result Execute(
          ExternalCommandData commandData,
          ref string message,
          ElementSet elements)
        {
            // (you can gain access to stuff via following variables, should you need it):
            UIApplication uiapp = commandData.Application;
            //UIDocument uidoc = uiapp.ActiveUIDocument;
            //Application app = uiapp.Application;
            //Document doc = uidoc.Document;

            DotviewerCadExporter.src.CadExport.src.CadExporter cadExporter = new src.CadExport.src.CadExporter(uiapp);

            return Result.Succeeded;
        }
    }

    /// <summary>
    /// Launches version form (form with info about add-in version).
    /// </summary>
    [Transaction(TransactionMode.Manual)]
    [Regeneration(RegenerationOption.Manual)]
    public class VersionCommand : IExternalCommand
    {
        public Result Execute(
          ExternalCommandData commandData,
          ref string message,
          ElementSet elements)
        {
            TaskDialog.Show ("Version", String.Format ("Version of the add-in: {0}", DotviewerCadExporter.src.utils.MiscUtils.GetAddinVersionInMajorMinorPatchFormat()));
            
            return Result.Succeeded;
        }
    }
}
