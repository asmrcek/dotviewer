using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.IO;
using System.Windows.Forms;
using Autodesk.Revit.UI;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI.Selection;

namespace DotviewerCadExporter.src.CadExport.src
{
  /// <summary>
  /// Container object that holds information about a layer in the imported CAD file.
  /// </summary>
  [Autodesk.Revit.Attributes.Transaction(Autodesk.Revit.Attributes.TransactionMode.Manual)]
  public class LayerInfo
  {
    public Category LayerRevitObject;

    public string Name;

    byte R;
    byte G;
    byte B;
    public string Color;
    
    public string FbxFilename;
     
    public LayerInfo (Category layer)
    {
      this.LayerRevitObject = layer;

      this.Name = layer.Name;

      this.R = layer.Material.Color.Red;
      this.G = layer.Material.Color.Green;
      this.B = layer.Material.Color.Blue;
      this.Color = "[" + this.R + ", " + this.G + ", " + this.B + "]";
    }
    

    /// <summary>
    /// Exports the current "state" of document/view to a FBX file. It's assumed that you hid all layers
    /// except this before you have called this method. By doing that, you have ensured that FBX will contain 
    /// objecsts from only this one layer.
    /// 
    /// </summary>
    /// <param name="layerInfo"></param>
    /// <param name="directory"></param>
    /// <param name="views"></param>
    /// <param name="dbDocument"></param>
    /// <param name="fbxExportOptions"></param>
    /// <returns></returns>
    public bool ExportLayerToFbxFile(string directory, ViewSet views, Document dbDocument, FBXExportOptions fbxExportOptions)
    {
      // http://www.revitapidocs.com/2015/02b2efba-9d7c-88bc-b43e-a541e169d832.htm
      string layerName = this.Name;

      bool exported;

      using (Transaction trans = new Transaction(dbDocument, "FBX Export of layer " + layerName))
      {
        trans.Start();

        var filename = "layer_" + layerName;

        exported = dbDocument.Export(directory, filename, views, fbxExportOptions);

        this.FbxFilename = filename + ".fbx";
        
        // note: calling .RollBack() since we're not making any changes to Revit document... maybe we could have also called Commit(), who knows
        trans.RollBack();
      }

      return exported;
    }

    /// <summary>
    /// Creates and saves JSON file with info about layers looking like this:
    /// 
    /// {
    ///  "0":
    ///  {
    ///    "layerColor": [0,0,0],
    ///    "layerFile": "layer_0.fbx"
    ///  },
    ///
    ///  "EL":
    ///  {
    ///    "layerColor": [126,78,165],
    ///    "layerFile": "layer_EL.fbx"
    ///  },
    /// }
    /// </summary>
    /// <param name="layerInfos"></param>
    /// <param name="directory"></param>
    /// <param name="layerInfoJsonFilename"></param>
    public static void ExportLayerInfosToJson(List<LayerInfo> layerInfos, string directory, string layerInfoJsonFilename)
    {
      var NEWLINE = Environment.NewLine;

      var layerInfosAsString = "";

      for (int i = 0; i < layerInfos.Count; i++)
      {
        var layerInfo = layerInfos.ElementAt(i);

        var delimeter = $",{NEWLINE}";

        // don't add ","  if this is the last record
        if (i == layerInfos.Count - 1)
        {
          delimeter = $"{NEWLINE}";
        }

        var curLayerInfoAsString = $@"
  ""{layerInfo.Name}"":
  {{
    ""layerColor"": {layerInfo.Color},
    ""layerFile"": ""{layerInfo.FbxFilename}""
  }}{delimeter}";

        layerInfosAsString += curLayerInfoAsString;
      }

      var jsonAsString = $"{{{layerInfosAsString}}}";

      File.WriteAllText (Path.Combine(directory, layerInfoJsonFilename), jsonAsString);
    }
  }

  [Autodesk.Revit.Attributes.Transaction(Autodesk.Revit.Attributes.TransactionMode.Manual)]
  public class CadExporter
  {
    DotviewerCadExporter.src.CadExport.ui.ExportForm exportForm;
    Autodesk.Revit.ApplicationServices.Application Application;

    // ------------------------------------------------------------------------
    // CONSTRUCTOR
    // ------------------------------------------------------------------------
    
    public CadExporter(UIApplication uiApp)
    {
      this.Application = uiApp.Application;

      ///////////////////////////////////////////
      // INIT 
      ///////////////////////////////////////////

      this.exportForm = new DotviewerCadExporter.src.CadExport.ui.ExportForm(this);

      this.exportForm.ShowDialog();

      //this.exportCadFromRevit (@"C:\projects\web\job\dotviewer\application\cad_models\sample_tonda_regions_and_surfaces.dwg", @"C:\projects\web\job\dotviewer\application\cad_models\empty");
    }

    // ------------------------------------------------------------------------
    // MEMBER METHODS
    // ------------------------------------------------------------------------

    /// <summary>
    /// Changes the name of all Revit materials in the project from Revit's default which is something 
    /// like "Render Material 165-128-178" where the numbers denote R, G, B of the material, 
    /// to our custom name. This is useful because the information about the material name 
    /// is buried in the exported FBX and can be used by us. We change the name because 
    /// Revit can decide to change the default naming in future releases which would break 
    /// our Dotconverter application code. But by renaming it to our name, the name will 
    /// ALWAYS be consistent, so even when Revit changes default naming for materials, 
    /// it won't affect us.
    /// 
    /// It would be better if we could rename only those materials from project that are actually 
    /// used by CAD objects, but I haven't found any way how to determine which materials are used 
    /// and which not, so it's safer and easier just to rename all of them.
    /// 
    /// Note:
    /// It's NOT sufficient just to rename all materials that are assigned to layers! That's because some 
    /// CAD objects are not colored by-layer, but by-object (by-entity).
    /// </summary>
    void ChangeAllMaterialNamesToOurNames (Document dbDocument)
    {
      FilteredElementCollector elementCollector = new FilteredElementCollector(dbDocument);
      elementCollector.WherePasses(new ElementClassFilter(typeof(Material)));
      IList<Element> materials = elementCollector.ToElements();

      using (Transaction trans = new Transaction(dbDocument, "material_renaming_to_our_dotconverter_name"))
      {
        trans.Start();

        int materialNumberId = 0;
        foreach (Element materialElement in materials)
        {
          Material material = materialElement as Material;

          var originalMaterialName = material.Name;

          var R = material.Color.Red;
          var G = material.Color.Green;
          var B = material.Color.Blue;

          // encode RGB color value into the name, also append material number id to the end to make the name unique (just to be sure)
          var newMaterialName = "DotconverterMaterial__" + R + "_" + G + "_" + B + "__" + materialNumberId;

          // (debug)
          //Application.WriteJournalComment("Old material Name: " + originalMaterialName + ", Renamed name: " + newMaterialName, false);
          
          material.Name = newMaterialName;

          materialNumberId++;
        }

        trans.Commit();
      }
    }

    List<LayerInfo> getLayerInfoObjects(Document dbDocument)
    {
      FilteredElementCollector eCollector = new FilteredElementCollector(dbDocument);
      eCollector.OfClass(typeof(ImportInstance));

      List<Category> layerObjects = new List<Category>();

      // collect layers
      foreach (ImportInstance e in eCollector)
      {
        foreach (Category layer in e.Category.SubCategories)
        {
          layerObjects.Add(layer);
        }
      }
      
      List<LayerInfo> layerInfos = new List<LayerInfo>();

      // Init and collect layer info objects.
      foreach (Category layer in layerObjects)
      {
        layerInfos.Add (new LayerInfo(layer));
      }

      return layerInfos;
    }

    Autodesk.Revit.DB.Document createNewEmptyRevitDocumentAndSave(string saveToPath)
    {
      Autodesk.Revit.DB.Document dbDocument = this.Application.NewProjectDocument(UnitSystem.Metric);

      var saveOptions = new Autodesk.Revit.DB.SaveAsOptions();
      saveOptions.OverwriteExistingFile = true;
      // prevent creation of .0001, .0002 etc. backup files; unfortunately the lowest we can set this is 1, so 1 backup file (.0001) will still be created
      saveOptions.MaximumBackups = 1;

      dbDocument.SaveAs(saveToPath, saveOptions);

      return dbDocument;
    }

    void createAndActivate3dView(UIDocument uiDocument, Document dbDocument)
    {
      // create a new 3D view (necessary so we can export)
      View3D view3D;

      var direction = new XYZ(-1, 1, -1);
      var collector = new FilteredElementCollector(dbDocument);
      var viewFamilyType = collector.OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>()
          .FirstOrDefault(x => x.ViewFamily == ViewFamily.ThreeDimensional);

      using (Transaction ttNew = new Transaction(dbDocument, "setting_new_3dview"))
      {
        ttNew.Start();
        view3D = View3D.CreateIsometric(
            dbDocument, viewFamilyType.Id);

        view3D.SetOrientation(new ViewOrientation3D(
            direction, new XYZ(0, 1, 1), new XYZ(0, 1, -1)));
        ttNew.Commit();

      }

      uiDocument.ActiveView = view3D;

      // Alternatively, we can also do this (the disadvantage is that when conversion is over, we would need 
      // to close the 3D view so we are in the Floor Plan where placeholder revit document's text /"You can close this file" or whatever it is/
      // is displayed. So we don't use this approach. And also we would need to pass UIApplication uiApp argument to method.
      //			RevitCommandId commandId = RevitCommandId.LookupPostableCommandId(PostableCommand.Default3DView);
      //            if (uiApp.CanPostCommand(commandId))
      //            {
      //            	uiApp.PostCommand(commandId);
      //            }
      //            else
      //            {
      //            	// print error?
      //            }
    }

    ElementId importCadFile(string inputFilePath, Document dbDocument, Autodesk.Revit.DB.View view)
    {
      // note: it's called DWG import options, but it applies to DXF as well
      DWGImportOptions dwgImportOptions = new DWGImportOptions();

      ElementId elementId = null;

      using (Transaction trans = new Transaction(dbDocument, "import_cad_file"))
      {
        trans.Start();

        bool imported = dbDocument.Import(inputFilePath, dwgImportOptions, view, out elementId);

        if (imported)
        {
          trans.Commit();
        }
        else
        {
          MessageBox.Show(string.Format("Error while importing CAD file '{0}'.", inputFilePath), "Cannot import CAD file", MessageBoxButtons.OK, MessageBoxIcon.Warning);

          trans.RollBack();
        }
      }

      return elementId;
    }

    bool exportEachLayerToSeparateFbx(string outputPathForFbxFiles, UIDocument uiDocument, Document dbDocument)
    {
      // ensure that directory for FBX files exists
      Directory.CreateDirectory(outputPathForFbxFiles);

      // create a new default 3D view (necessary so we can export), it will be set as the current view
      this.createAndActivate3dView(uiDocument, dbDocument);

      // init view set with the current view (Revit's Export method needs ViewSet as an argument)
      ViewSet views = new ViewSet();
      views.Insert(dbDocument.ActiveView);

      // init options for FBX export (the default ones are be sufficient)
      FBXExportOptions optionsFbx = new FBXExportOptions();

      // collect layers from the CAD file
      List<LayerInfo> layerInfos = this.getLayerInfoObjects(dbDocument);

      this.ChangeAllMaterialNamesToOurNames(dbDocument);

      List<string> layerNamesThatFailedToExport = new List<string>();

      // go layer by layer, make only the current one visible and export to FBX
      foreach (LayerInfo layerInfo in layerInfos)
      {
        var layer = layerInfo.LayerRevitObject;

        using (Transaction trans = new Transaction(dbDocument, "hiding_all_layers_except_" + layerInfo.Name))
        {
          trans.Start();

          // hide all layers
          foreach (LayerInfo otherLayerInfo in layerInfos)
          {
            var otherLayer = otherLayerInfo.LayerRevitObject;

            uiDocument.ActiveView.SetCategoryHidden(otherLayer.Id, true);
          }

          // make the current layer visible
          uiDocument.ActiveView.SetCategoryHidden(layer.Id, false);

          trans.Commit();
        }

        // export currently visible layer to its own FBX file
        bool exported = layerInfo.ExportLayerToFbxFile (outputPathForFbxFiles, views, dbDocument, optionsFbx);

        if (!exported)
        {
          layerNamesThatFailedToExport.Add(layerInfo.Name);
        }
      }

      // export layer infos JSON (we'll export to the same directory as FBX files are exported)
      LayerInfo.ExportLayerInfosToJson(layerInfos, outputPathForFbxFiles, "layer_info.json");
      
      // all layers exported okay
      if (layerNamesThatFailedToExport.Count() == 0)
      {
        return true;
      }
      // some layer failed to export
      else
      {
        // TODO test
        MessageBox.Show(string.Format("The following layers failed to export into FBX file: '{0}'.", layerNamesThatFailedToExport.ToArray().ToString()), "Some layers didn't export", MessageBoxButtons.OK, MessageBoxIcon.Warning);

        return false;
      }
    }

    string createTempDirectory(string tempDirectoryBaseName)
    {
      string tempDirectoryPath = Path.Combine(Path.GetTempPath(), tempDirectoryBaseName, Path.GetRandomFileName());
      Directory.CreateDirectory(tempDirectoryPath);

      return tempDirectoryPath;
    }

    bool exportCad(string inputFilePath, string outputZipPath, UIDocument uiDocument)
    {
      // -------------------------------------------------
      // INIT 
      // -------------------------------------------------

      //UIDocument uiDocument = this.ActiveUIDocument;
      //Document dbDocument = this.ActiveUIDocument.Document;

      Document dbDocument = uiDocument.Document;

      //Document MyDoc = uiDocument.Document;

      // -------------------------------------------------
      // IMPORT DXF/DWG
      // -------------------------------------------------

      // TODO terminate if null is returned (import not successfull)?
      ElementId elementId = this.importCadFile(inputFilePath, dbDocument, uiDocument.ActiveView);

      // -------------------------------------------------
      // EXPORT EACH LAYER TO ITS OWN FBX
      // -------------------------------------------------

      string tempDirectoryPath = this.createTempDirectory(String.Format("revit_cad_export_tmp__{0}", this.exportForm.getInputCadBaseNameWithoutExtension()));

      string outputPathForFbxFiles = tempDirectoryPath + @"\cad_export_data";
      string outputPathForExportManifestFile = tempDirectoryPath + @"\" + DotviewerCadExporter.src.CadExport.ui.ExportForm.cadExportManifestFileName;

      // TODO terminate if fbxsExported is false? (some layer didn't export?)
      bool fbxsExported = this.exportEachLayerToSeparateFbx(outputPathForFbxFiles, uiDocument, dbDocument);
      
      // -------------------------------------------------
      // ZIP THE ENTIRE CAD EXPORT
      // -------------------------------------------------

      DotviewerCadExporter.src.utils.ZipUtils.ZipFolder(outputZipPath, null, tempDirectoryPath);

      // -------------------------------------------------

      MessageBox.Show(string.Format("The export of CAD file '{0}' has finished successfully! The exported data can be found at '{1}.'", inputFilePath, outputZipPath), "Export finished", MessageBoxButtons.OK, MessageBoxIcon.Information);

      // FIXME return appropriate boolean, not true
      return true;
    }

    // TODO make it return bool?
    public void exportCadFromRevit(string inputFilePath, string outputZipPath)
    {
      //---------------------------------------------------
      // INIT REVIT PROJECT FOR WORKING
      //---------------------------------------------------

      // We need to create a new Revit project where our 
      // operations will take place.

      string tempDirectoryForRevitProjectDocuments = this.createTempDirectory(String.Format("revit_cad_export_tmp_documents__{0}", this.exportForm.getInputCadBaseNameWithoutExtension()));

      string tmpWorkingRevitDocumentPath = Path.Combine(tempDirectoryForRevitProjectDocuments, "tmprevit.rvt");

      Autodesk.Revit.DB.Document dbDocument = this.createNewEmptyRevitDocumentAndSave(tmpWorkingRevitDocumentPath);

      UIApplication uiApp = new UIApplication(dbDocument.Application);

      uiApp.OpenAndActivateDocument(dbDocument.PathName);
      
      //---------------------------------------------------
      // EXPORT (CONVERT) CAD
      //---------------------------------------------------

      // TODO do something with the bool?
      bool exported = this.exportCad(inputFilePath, outputZipPath, uiApp.ActiveUIDocument);
      
      // (conversion finished)

      //---------------------------------------------------
      // CREATE PLACEHOLDER REVIT DOCUMENT
      //---------------------------------------------------

      // We need to create a "placeholder" Revit project and open it in 
      // order to be able to close the working Revit project. We have to
      // do this because unfortunately, it's not possible to close
      // document that is currently active programatically via Revit API.

      string tmpPlaceholderRevitDocumentPath = Path.Combine(tempDirectoryForRevitProjectDocuments, "placeholder.rvt");

      Autodesk.Revit.DB.Document dbDocumentPlaceholder = this.createNewEmptyRevitDocumentAndSave(tmpPlaceholderRevitDocumentPath);

      var docPlaceholder = uiApp.OpenAndActivateDocument(dbDocumentPlaceholder.PathName);

      using (Transaction trans = new Transaction(dbDocumentPlaceholder, "Creating a Text note"))
      {
        XYZ origin = new XYZ(0, 0, 0);
        ElementId defaultTypeId = dbDocumentPlaceholder.GetDefaultElementTypeId(ElementTypeGroup.TextNoteType);

        trans.Start();

        TextNote note = TextNote.Create(dbDocumentPlaceholder, uiApp.ActiveUIDocument.ActiveView.Id, origin, "You can close this file.", defaultTypeId);

        trans.Commit();
      }
      dbDocumentPlaceholder.Save();

      //---------------------------------------------------
      // CLOSE AND DELETE WORKING PROJECT
      //---------------------------------------------------

      // close the working Revit document (this will work now, since currently 
      // activated document is the placeholder one)
      dbDocument.Close(false);

      // delete the working document (no longer needed)
      System.IO.File.Delete(tmpWorkingRevitDocumentPath);
    }
  }
}
