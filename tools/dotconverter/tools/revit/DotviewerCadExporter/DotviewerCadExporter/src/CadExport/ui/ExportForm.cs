using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Data;
using System.Drawing;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.IO;
using System.Diagnostics;

namespace DotviewerCadExporter.src.CadExport.ui
{
  public partial class ExportForm : Form
  {
    DotviewerCadExporter.src.CadExport.ui.HelpForm helpForm;

    DotviewerCadExporter.src.CadExport.src.CadExporter app;

    public string inputCadFilePath;
    public string outputPath;

    Autodesk.Revit.UI.FileSaveDialog saveDialog;
    Autodesk.Revit.UI.FileOpenDialog openDialog;

    public static string cadExportManifestFileName = "revit_cad_export_manifest.json";
    
    bool isOutputPathValid = false;
    bool isInputFileValid = false;

    enum ValidationTypes { InputValidation, OutputValidation, ValidateAll };

    // ------------------------------------------------------------------------
    // CONSTRUCTOR
    // ------------------------------------------------------------------------

    public ExportForm(DotviewerCadExporter.src.CadExport.src.CadExporter app)
    {
      InitializeComponent();
      
      this.app = app;
      
      this.saveDialog = new Autodesk.Revit.UI.FileSaveDialog("CAD export file|*.zip");
      
      this.openDialog = new Autodesk.Revit.UI.FileOpenDialog("CAD files|*.dxf;*.dwg");

      this.validateForm(ValidationTypes.ValidateAll);
    }

    // ------------------------------------------------------------------------
    // ACCESSORS
    // ------------------------------------------------------------------------

    /// <summary>
    /// Returns a default name for the ZIP file with CAD export files.
    /// </summary>
    /// <param name="cadFileName">(base) name of the CAD file, i.e. without extension</param>
    /// <returns></returns>
    public string getDefaultCadExportZipFilename()
    {
      return String.Format("revit_cad_export__{0}.zip", this.getInputCadBaseNameWithoutExtension());
    }

    public string getInputCadBaseNameWithoutExtension()
    {
      if (this.inputCadFilePath == null)
      {
        // if path to input CAD file hasn't yet been specified, we return empty string
        return "";
      }

      return Path.GetFileNameWithoutExtension(this.inputCadFilePath);
    }

    string getInputFileNotSpecifiedError()
    {
      return "You haven't specified an input file. Pleasy specify an input file.";
    }

    string getInputFileNotExistsError()
    {
      return "The input file at the given path doesn't exist. Please specify a valid, existing input file.";
    }

    string getInputFileIncorrectFileFormatError()
    {
      return "The input file at the given path isn't a CAD file (DWG/DXF). Please select a DWG/DXF input file.";
    }

    //string getOutputDirectoryNotEmptyError(string outputDirectoryName)
    //{
    //  return string.Format(@"Directory '{0}\' isn't empty. Please select an empty directory.", outputDirectoryName);
    //}

    string getOutputDirectoryNotExistsError(string outputDirectoryName)
    {
      return string.Format(@"Directory '{0}\' doesn't exist. Please select an existing directory.", outputDirectoryName);
    }

    string getOutputPathNotSpecifiedError()
    {
      return "You haven't specified an output path. Please specify an output path.";
    }

    string getPathNotValidError()
    {
      return "The specified path isn't a valid path. Please specify a valid path.";
    }

    // ------------------------------------------------------------------------
    // MEMBER METHODS
    // ------------------------------------------------------------------------

    // -------------------------------------------------
    // VALIDATION
    // -------------------------------------------------

    bool validateForm(ValidationTypes validationType)
    {
      switch (validationType)
      {
        case ValidationTypes.InputValidation:
          {
            this.isInputFileValid = this.validateInputFilePath();
          }
          break;

        case ValidationTypes.OutputValidation:
          {
            this.isOutputPathValid = this.validateOutputPath();

          }
          break;

        case ValidationTypes.ValidateAll:
          {
            this.isInputFileValid = this.validateInputFilePath();
            this.isOutputPathValid = this.validateOutputPath();
          }
          break;
      }

      // enable copy to clipboard button only if the output path is actually valid
      copyOutputPathToClipboardButton.Enabled = this.isOutputPathValid;

      bool isValid = this.isInputFileValid && this.isOutputPathValid;

      if (isValid)
      {
        this.enableExportButton();
      }
      else
      {
        this.disableExportButton();
      }

      return isValid;
    }
    bool validateOutputPath()
    {
      if (this.outputPath == null)
      {
        this.outputPathErrorLabel.Text = this.getOutputPathNotSpecifiedError();

        return false;
      }

      bool isPathValid = this.IsValidPath(this.outputPath);
      if (!isPathValid)
      {
        this.outputPathErrorLabel.Text = this.getPathNotValidError();

        return false;
      }


      string pathToOutputDirectory = new FileInfo(this.outputPath).DirectoryName;
      string outputDirectoryName = new FileInfo(this.outputPath).Directory.Name;

      bool outputDirectoryExists = new FileInfo(this.outputPath).Directory.Exists;
      if (!outputDirectoryExists)
      {
        this.outputPathErrorLabel.Text = this.getOutputDirectoryNotExistsError(pathToOutputDirectory);

        return false;
      }

      //bool outputDirectoryIsEmpty = IsDirectoryEmpty(pathToOutputDirectory);
      //if (!outputDirectoryIsEmpty)
      //{
      //  this.outputPathErrorDirNotEmptyLabel.Text = this.getOutputDirectoryNotEmptyError(outputDirectoryName);

      //  return false;
      //}

      this.outputPathErrorLabel.Text = "";
      return true;
    }

    bool validateInputFilePath()
    {
      if (this.inputCadFilePath == null)
      {
        this.inputFileErrorLabel.Text = this.getInputFileNotSpecifiedError();

        return false;
      }

      bool isPathValid = this.IsValidPath(this.inputCadFilePath);
      if (!isPathValid)
      {
        this.inputFileErrorLabel.Text = this.getPathNotValidError();

        return false;
      }


      bool inputCadFileExists = new FileInfo(this.inputCadFilePath).Exists;
      if (!inputCadFileExists)
      {
        this.inputFileErrorLabel.Text = this.getInputFileNotExistsError();

        return false;
      }

      string inputCadFileExtension = new FileInfo(this.inputCadFilePath).Extension;
      bool inputCadFileHasCadExtension = (inputCadFileExtension == ".dwg") || (inputCadFileExtension == ".dxf");

      if (!inputCadFileHasCadExtension)
      {
        this.inputFileErrorLabel.Text = this.getInputFileIncorrectFileFormatError();

        return false;
      }


      this.inputFileErrorLabel.Text = "";
      return true;
    }

    private bool IsValidPath(string path, bool exactPath = true)
    {
      bool isValid = true;

      try
      {
        string fullPath = Path.GetFullPath(path);

        if (exactPath)
        {
          string root = Path.GetPathRoot(path);
          isValid = string.IsNullOrEmpty(root.Trim(new char[] { '\\', '/' })) == false;
        }
        else
        {
          isValid = Path.IsPathRooted(path);
        }
      }
      catch (Exception ex)
      {
        isValid = false;
      }

      return isValid;
    }

    // -------------------------------------------------
    // PATHS
    // -------------------------------------------------

    //public bool IsDirectoryEmpty(string path)
    //{
    //  return (Directory.GetFileSystemEntries(path).Length == 0);
    //}

    string getOutputPathForExportedFiles()
    {
      this.saveDialog.InitialFileName = this.getDefaultCadExportZipFilename();

      this.saveDialog.Show();

      Autodesk.Revit.DB.ModelPath selectedSavePath = this.saveDialog.GetSelectedModelPath();

      if (selectedSavePath == null)
      {
        return null;
      }
      else
      {
        return Autodesk.Revit.DB.ModelPathUtils.ConvertModelPathToUserVisiblePath(selectedSavePath);
      }
    }

    string getInputPathForCadFile()
    {
      this.openDialog.Show();

      Autodesk.Revit.DB.ModelPath selectedInputPath = this.openDialog.GetSelectedModelPath();

      if (selectedInputPath == null)
      {
        return null;
      }
      else
      {
        return Autodesk.Revit.DB.ModelPathUtils.ConvertModelPathToUserVisiblePath(selectedInputPath);
      }
    }

    // -------------------------------------------------
    // EVENTS
    // -------------------------------------------------

    void ExportFormLoad(object sender, EventArgs e)
    {
      
    }
    
    void HelpButtonClick(object sender, EventArgs e)
    {
      if (this.helpForm == null)
      {
          this.helpForm = new HelpForm();
      }

      this.helpForm.Show();
    }

    void SelectCadInputFileButtonClick(object sender, EventArgs e)
    {
      this.inputCadFilePath = this.getInputPathForCadFile();

      if (this.inputCadFilePath != null)
      {
        this.cadFileInputTextBox.Text = this.inputCadFilePath;
      }

      this.validateForm(ValidationTypes.InputValidation);

      this.Focus();
    }

    void CadFileInputTextBoxTextChanged(object sender, EventArgs e)
    {
      if (this.cadFileInputTextBox.Text != null)
      {
        this.inputCadFilePath = this.cadFileInputTextBox.Text;
      }

      this.validateForm(ValidationTypes.InputValidation);
    }

    void CadFileInputTextBoxLeave(object sender, EventArgs e)
    {
      this.validateForm(ValidationTypes.InputValidation);
    }

    void SelectOutputPathButtonClick(object sender, EventArgs e)
    {
      this.outputPath = this.getOutputPathForExportedFiles();

      if (this.outputPath != null)
      {
        this.ouputPathTextBox.Text = outputPath;

        this.outputDirectoryLabel.Text = new FileInfo(outputPath).DirectoryName;
      }

      this.validateForm(ValidationTypes.OutputValidation);

      this.Focus();
    }

    void OuputPathTextBoxTextChanged(object sender, EventArgs e)
    {
      if (this.ouputPathTextBox.Text != null)
      {
        this.outputPath = this.ouputPathTextBox.Text;
      }

      this.validateForm(ValidationTypes.OutputValidation);
    }

    void OuputPathTextBoxLeave(object sender, EventArgs e)
    {
      if (this.outputPath != null)
      {
        this.ouputPathTextBox.Text = this.outputPath;

        this.outputDirectoryLabel.Text = new FileInfo(outputPath).DirectoryName;
      }

      this.validateForm(ValidationTypes.OutputValidation);
    }

    void ExportButtonClick(object sender, EventArgs e)
    {
      bool validData = this.validateForm(ValidationTypes.ValidateAll);

      if (validData)
      {
        string exportButtonText = this.exportButton.Text;

        this.exportButton.Text = "... exporting";
        this.exportButton.Enabled = false;

        this.app.exportCadFromRevit(this.inputCadFilePath, this.outputPath);

        // restore original text
        this.exportButton.Text = exportButtonText;
        this.exportButton.Enabled = true;

        if (this.openOutputDirectoryAfterExportCheckBox.Checked)
        {
          // open explorer with output path folder
          Process.Start (new FileInfo(outputPath).DirectoryName);
        }
      }
    }

    void disableExportButton()
    {
      exportButton.Enabled = false;
    }

    void enableExportButton()
    {
      exportButton.Enabled = true;
    }

    void CopyOutputPathToClipboardButtonClick(object sender, EventArgs e)
    {
      Clipboard.SetText(this.outputPath);
    }
  }
}
