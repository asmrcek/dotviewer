using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using Autodesk.Revit.UI;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI.Selection;
using System.Reflection;

namespace DotviewerCadExporter.src.utils
{
  /// <summary>
  /// Miscellaneous utility methods.
  /// </summary>
  class MiscUtils
  {
    /// <summary>
    /// Returns version of the add-in in major.minor.patch format.
    /// </summary>
    /// <returns>"1.0.0", "1.3.7" etc.</returns>
    public static string GetAddinVersionInMajorMinorPatchFormat()
    {
      // string like "1.0.0.0"
      string assemblyVersion = Assembly.GetExecutingAssembly().GetName().Version.ToString();

      // we want string like "1.0.0" so we have to modify the assembly version string
      string[] assemblyVersionSplitted = assemblyVersion.Split('.');
      string majorMinorPatchVersion = String.Format("{0}.{1}.{2}", assemblyVersionSplitted[0], assemblyVersionSplitted[1], assemblyVersionSplitted[2]);

      return majorMinorPatchVersion;
    }

    public static void AssignElementNameAsGarbage (Autodesk.Revit.ApplicationServices.Application application, Document doc)
    {
      FilteredElementCollector collector = new FilteredElementCollector(doc);
      collector.WhereElementIsElementType();
      FilteredElementCollector collector1 = new FilteredElementCollector(doc);
      collector1.UnionWith(collector1.WhereElementIsNotElementType());

      string info = "What names cannot be set:\r\n";
      ICollection<ElementId> ids = collector.ToElementIds();
      using (Transaction trans = new Transaction(doc, "AssignElementNameToGarbage"))
      {
        trans.Start();
        foreach (ElementId id in ids)
        {
          Element e = doc.GetElement(id);
          try
          {
            e.Name = Guid.NewGuid().ToString();
          }
          catch
          {
            info += string.Format(" ID:{0} Type:{1} Category:{2}\r\n", e.Id, e.GetType().Name, e.Category == null ? "null" : e.Category.Name);
          }
        }
        //trans.Commit();
        trans.RollBack();
      }

      application.WriteJournalComment(info, false);
    }

    public static void PrintOutElementNames (Autodesk.Revit.ApplicationServices.Application application, Document doc)
    {
      FilteredElementCollector collector = new FilteredElementCollector(doc);
      collector.WhereElementIsElementType();
      FilteredElementCollector collector1 = new FilteredElementCollector(doc);
      collector1.UnionWith(collector1.WhereElementIsNotElementType());

      ICollection<ElementId> ids = collector.ToElementIds();

      string info = "Element ID\tType\tName\tCategory\r\n";
      using (Transaction trans = new Transaction(doc, "renaming "))
      {
        trans.Start();


        foreach (ElementId id in ids)
        {
          Element e = doc.GetElement(id);

          info += string.Format("{0}\t{1}\t<{2}>\t{3}\r\n", e.Id, e.GetType().Name, e.Name, e.Category == null ? "null" : e.Category.Name);
        }

        //trans.Commit();
        trans.RollBack(); // dont wanna actually change names for now..
      }
      
      application.WriteJournalComment("CURAK", false);
      application.WriteJournalComment(info, false);
    }
  }
}
