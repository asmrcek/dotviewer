namespace DotviewerCadExporter.src.CadExport.ui
{
  partial class ExportForm
  {
    /// <summary>
    /// Required designer variable.
    /// </summary>
    private System.ComponentModel.IContainer components = null;

    /// <summary>
    /// Clean up any resources being used.
    /// </summary>
    /// <param name="disposing">true if managed resources should be disposed; otherwise, false.</param>
    protected override void Dispose(bool disposing)
    {
      if (disposing && (components != null))
      {
        components.Dispose();
      }
      base.Dispose(disposing);
    }

    #region Windows Form Designer generated code

    /// <summary>
    /// Required method for Designer support - do not modify
    /// the contents of this method with the code editor.
    /// </summary>
    private void InitializeComponent()
    {
      System.ComponentModel.ComponentResourceManager resources = new System.ComponentModel.ComponentResourceManager(typeof(ExportForm));
      this.cadFileInputTextBox = new System.Windows.Forms.TextBox();
      this.selectCadInputFileButton = new System.Windows.Forms.Button();
      this.label1 = new System.Windows.Forms.Label();
      this.label2 = new System.Windows.Forms.Label();
      this.label3 = new System.Windows.Forms.Label();
      this.label4 = new System.Windows.Forms.Label();
      this.label5 = new System.Windows.Forms.Label();
      this.label6 = new System.Windows.Forms.Label();
      this.label7 = new System.Windows.Forms.Label();
      this.selectOutputPathButton = new System.Windows.Forms.Button();
      this.ouputPathTextBox = new System.Windows.Forms.TextBox();
      this.exportButton = new System.Windows.Forms.Button();
      this.helpButton = new System.Windows.Forms.Button();
      this.label8 = new System.Windows.Forms.Label();
      this.label9 = new System.Windows.Forms.Label();
      this.label11 = new System.Windows.Forms.Label();
      this.label10 = new System.Windows.Forms.Label();
      this.outputDirectoryLabel = new System.Windows.Forms.Label();
      this.inputFileErrorLabel = new System.Windows.Forms.Label();
      this.outputPathErrorLabel = new System.Windows.Forms.Label();
      this.label12 = new System.Windows.Forms.Label();
      this.label13 = new System.Windows.Forms.Label();
      this.copyOutputPathToClipboardButton = new System.Windows.Forms.Button();
      this.label14 = new System.Windows.Forms.Label();
      this.openOutputDirectoryAfterExportCheckBox = new System.Windows.Forms.CheckBox();
      this.SuspendLayout();
      // 
      // cadFileInputTextBox
      // 
      this.cadFileInputTextBox.Font = new System.Drawing.Font("Verdana", 9.75F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.cadFileInputTextBox.Location = new System.Drawing.Point(124, 91);
      this.cadFileInputTextBox.Name = "cadFileInputTextBox";
      this.cadFileInputTextBox.Size = new System.Drawing.Size(800, 23);
      this.cadFileInputTextBox.TabIndex = 0;
      this.cadFileInputTextBox.TextChanged += new System.EventHandler(this.CadFileInputTextBoxTextChanged);
      this.cadFileInputTextBox.Leave += new System.EventHandler(this.CadFileInputTextBoxLeave);
      // 
      // selectCadInputFileButton
      // 
      this.selectCadInputFileButton.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.selectCadInputFileButton.Location = new System.Drawing.Point(930, 90);
      this.selectCadInputFileButton.Name = "selectCadInputFileButton";
      this.selectCadInputFileButton.Size = new System.Drawing.Size(75, 23);
      this.selectCadInputFileButton.TabIndex = 1;
      this.selectCadInputFileButton.Text = "Browse...";
      this.selectCadInputFileButton.UseCompatibleTextRendering = true;
      this.selectCadInputFileButton.UseVisualStyleBackColor = true;
      this.selectCadInputFileButton.Click += new System.EventHandler(this.SelectCadInputFileButtonClick);
      // 
      // label1
      // 
      this.label1.Font = new System.Drawing.Font("Verdana", 9.75F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label1.Location = new System.Drawing.Point(10, 90);
      this.label1.Margin = new System.Windows.Forms.Padding(3, 0, 1, 0);
      this.label1.Name = "label1";
      this.label1.Size = new System.Drawing.Size(110, 23);
      this.label1.TabIndex = 2;
      this.label1.Text = "CAD Input File:";
      this.label1.TextAlign = System.Drawing.ContentAlignment.MiddleLeft;
      this.label1.UseCompatibleTextRendering = true;
      // 
      // label2
      // 
      this.label2.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label2.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label2.Location = new System.Drawing.Point(66, 50);
      this.label2.Name = "label2";
      this.label2.Size = new System.Drawing.Size(185, 18);
      this.label2.TabIndex = 3;
      this.label2.Text = "Select a CAD file (DWG/DXF).";
      this.label2.UseCompatibleTextRendering = true;
      // 
      // label3
      // 
      this.label3.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Bold, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label3.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label3.Location = new System.Drawing.Point(11, 50);
      this.label3.Margin = new System.Windows.Forms.Padding(0);
      this.label3.Name = "label3";
      this.label3.Size = new System.Drawing.Size(56, 16);
      this.label3.TabIndex = 4;
      this.label3.Text = "Step 1:";
      this.label3.UseCompatibleTextRendering = true;
      // 
      // label4
      // 
      this.label4.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Bold, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label4.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label4.Location = new System.Drawing.Point(11, 145);
      this.label4.Margin = new System.Windows.Forms.Padding(0);
      this.label4.Name = "label4";
      this.label4.Size = new System.Drawing.Size(56, 16);
      this.label4.TabIndex = 5;
      this.label4.Text = "Step 2:";
      this.label4.UseCompatibleTextRendering = true;
      // 
      // label5
      // 
      this.label5.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label5.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label5.Location = new System.Drawing.Point(66, 145);
      this.label5.Name = "label5";
      this.label5.Size = new System.Drawing.Size(948, 28);
      this.label5.TabIndex = 6;
      this.label5.Text = "Select output path for the CAD export file.";
      this.label5.UseCompatibleTextRendering = true;
      // 
      // label6
      // 
      this.label6.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label6.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label6.Location = new System.Drawing.Point(12, 263);
      this.label6.Name = "label6";
      this.label6.Size = new System.Drawing.Size(510, 15);
      this.label6.TabIndex = 7;
      this.label6.Text = "Revit will save ZIP file with exported CAD to the following location:";
      this.label6.UseCompatibleTextRendering = true;
      // 
      // label7
      // 
      this.label7.Font = new System.Drawing.Font("Verdana", 9.75F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label7.Location = new System.Drawing.Point(10, 190);
      this.label7.Margin = new System.Windows.Forms.Padding(3, 0, 1, 0);
      this.label7.Name = "label7";
      this.label7.Size = new System.Drawing.Size(110, 23);
      this.label7.TabIndex = 10;
      this.label7.Text = "Output:";
      this.label7.TextAlign = System.Drawing.ContentAlignment.MiddleLeft;
      this.label7.UseCompatibleTextRendering = true;
      // 
      // selectOutputPathButton
      // 
      this.selectOutputPathButton.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.selectOutputPathButton.Location = new System.Drawing.Point(930, 190);
      this.selectOutputPathButton.Name = "selectOutputPathButton";
      this.selectOutputPathButton.Size = new System.Drawing.Size(75, 23);
      this.selectOutputPathButton.TabIndex = 9;
      this.selectOutputPathButton.Text = "Browse...";
      this.selectOutputPathButton.UseCompatibleTextRendering = true;
      this.selectOutputPathButton.UseVisualStyleBackColor = true;
      this.selectOutputPathButton.Click += new System.EventHandler(this.SelectOutputPathButtonClick);
      // 
      // ouputPathTextBox
      // 
      this.ouputPathTextBox.Font = new System.Drawing.Font("Verdana", 9.75F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.ouputPathTextBox.Location = new System.Drawing.Point(124, 191);
      this.ouputPathTextBox.Name = "ouputPathTextBox";
      this.ouputPathTextBox.Size = new System.Drawing.Size(800, 23);
      this.ouputPathTextBox.TabIndex = 8;
      this.ouputPathTextBox.TextChanged += new System.EventHandler(this.OuputPathTextBoxTextChanged);
      this.ouputPathTextBox.Leave += new System.EventHandler(this.OuputPathTextBoxLeave);
      // 
      // exportButton
      // 
      this.exportButton.Enabled = false;
      this.exportButton.Font = new System.Drawing.Font("Verdana", 21.75F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.exportButton.ForeColor = System.Drawing.Color.SeaGreen;
      this.exportButton.Location = new System.Drawing.Point(12, 345);
      this.exportButton.Name = "exportButton";
      this.exportButton.Size = new System.Drawing.Size(993, 87);
      this.exportButton.TabIndex = 11;
      this.exportButton.Text = "Export";
      this.exportButton.UseCompatibleTextRendering = true;
      this.exportButton.UseVisualStyleBackColor = true;
      this.exportButton.Click += new System.EventHandler(this.ExportButtonClick);
      // 
      // helpButton
      // 
      this.helpButton.Font = new System.Drawing.Font("Microsoft Sans Serif", 9.75F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.helpButton.Location = new System.Drawing.Point(10, 468);
      this.helpButton.Name = "helpButton";
      this.helpButton.Size = new System.Drawing.Size(123, 35);
      this.helpButton.TabIndex = 12;
      this.helpButton.Text = "Show Help";
      this.helpButton.UseCompatibleTextRendering = true;
      this.helpButton.UseVisualStyleBackColor = true;
      this.helpButton.Click += new System.EventHandler(this.HelpButtonClick);
      // 
      // label8
      // 
      this.label8.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label8.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label8.Location = new System.Drawing.Point(66, 242);
      this.label8.Name = "label8";
      this.label8.Size = new System.Drawing.Size(401, 16);
      this.label8.TabIndex = 14;
      this.label8.Text = "Peform the export.";
      this.label8.UseCompatibleTextRendering = true;
      // 
      // label9
      // 
      this.label9.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Bold, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label9.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label9.Location = new System.Drawing.Point(11, 242);
      this.label9.Margin = new System.Windows.Forms.Padding(0);
      this.label9.Name = "label9";
      this.label9.Size = new System.Drawing.Size(56, 16);
      this.label9.TabIndex = 13;
      this.label9.Text = "Step 3:";
      this.label9.UseCompatibleTextRendering = true;
      // 
      // label11
      // 
      this.label11.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Bold, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label11.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label11.Location = new System.Drawing.Point(11, 449);
      this.label11.Margin = new System.Windows.Forms.Padding(0);
      this.label11.Name = "label11";
      this.label11.Size = new System.Drawing.Size(150, 17);
      this.label11.TabIndex = 15;
      this.label11.Text = "Need detailed help?";
      this.label11.UseCompatibleTextRendering = true;
      // 
      // label10
      // 
      this.label10.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label10.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label10.Location = new System.Drawing.Point(12, 295);
      this.label10.Name = "label10";
      this.label10.Size = new System.Drawing.Size(746, 14);
      this.label10.TabIndex = 17;
      this.label10.Text = "You can then load this ZIP in Dotconverter to continue the conversion.";
      this.label10.UseCompatibleTextRendering = true;
      // 
      // outputDirectoryLabel
      // 
      this.outputDirectoryLabel.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.outputDirectoryLabel.ForeColor = System.Drawing.SystemColors.Highlight;
      this.outputDirectoryLabel.Location = new System.Drawing.Point(12, 278);
      this.outputDirectoryLabel.Name = "outputDirectoryLabel";
      this.outputDirectoryLabel.Size = new System.Drawing.Size(1002, 14);
      this.outputDirectoryLabel.TabIndex = 18;
      this.outputDirectoryLabel.UseCompatibleTextRendering = true;
      // 
      // inputFileErrorFileNotFoundLabel
      // 
      this.inputFileErrorLabel.ForeColor = System.Drawing.Color.Red;
      this.inputFileErrorLabel.Location = new System.Drawing.Point(124, 70);
      this.inputFileErrorLabel.Name = "inputFileErrorFileNotFoundLabel";
      this.inputFileErrorLabel.Size = new System.Drawing.Size(800, 18);
      this.inputFileErrorLabel.TabIndex = 19;
      this.inputFileErrorLabel.UseCompatibleTextRendering = true;
      // 
      // outputPathErrorDirNotEmptyLabel
      // 
      this.outputPathErrorLabel.ForeColor = System.Drawing.Color.Red;
      this.outputPathErrorLabel.Location = new System.Drawing.Point(124, 170);
      this.outputPathErrorLabel.Name = "outputPathErrorDirNotEmptyLabel";
      this.outputPathErrorLabel.Size = new System.Drawing.Size(800, 18);
      this.outputPathErrorLabel.TabIndex = 20;
      this.outputPathErrorLabel.UseCompatibleTextRendering = true;
      // 
      // label12
      // 
      this.label12.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label12.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label12.Location = new System.Drawing.Point(12, 316);
      this.label12.Name = "label12";
      this.label12.Size = new System.Drawing.Size(331, 20);
      this.label12.TabIndex = 21;
      this.label12.Text = "The fastest way to load it is to click the following button ";
      this.label12.UseCompatibleTextRendering = true;
      // 
      // label13
      // 
      this.label13.Font = new System.Drawing.Font("Verdana", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label13.ForeColor = System.Drawing.SystemColors.ControlDarkDark;
      this.label13.Location = new System.Drawing.Point(509, 316);
      this.label13.Name = "label13";
      this.label13.Size = new System.Drawing.Size(241, 20);
      this.label13.TabIndex = 22;
      this.label13.Text = "and paste the path to the Dotconverter.";
      this.label13.UseCompatibleTextRendering = true;
      // 
      // copyOutputPathToClipboardButton
      // 
      this.copyOutputPathToClipboardButton.Enabled = false;
      this.copyOutputPathToClipboardButton.Font = new System.Drawing.Font("Microsoft Sans Serif", 8.25F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.copyOutputPathToClipboardButton.Location = new System.Drawing.Point(338, 312);
      this.copyOutputPathToClipboardButton.Name = "copyOutputPathToClipboardButton";
      this.copyOutputPathToClipboardButton.Size = new System.Drawing.Size(164, 20);
      this.copyOutputPathToClipboardButton.TabIndex = 23;
      this.copyOutputPathToClipboardButton.Text = "Copy output path to clipboard";
      this.copyOutputPathToClipboardButton.UseCompatibleTextRendering = true;
      this.copyOutputPathToClipboardButton.UseVisualStyleBackColor = true;
      this.copyOutputPathToClipboardButton.Click += new System.EventHandler(this.CopyOutputPathToClipboardButtonClick);
      // 
      // label14
      // 
      this.label14.Font = new System.Drawing.Font("Microsoft Sans Serif", 9.75F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(238)));
      this.label14.Location = new System.Drawing.Point(10, 12);
      this.label14.Name = "label14";
      this.label14.Size = new System.Drawing.Size(1004, 32);
      this.label14.TabIndex = 24;
      this.label14.Text = "Welcome to the Dotviewer CAD Export add-in that exports a CAD file. Exported CAD " +
    "file can then be converted by Dotconverter and then visualized by Dotviewer.";
      this.label14.UseCompatibleTextRendering = true;
      // 
      // openOutputDirectoryAfterExportCheckBox
      // 
      this.openOutputDirectoryAfterExportCheckBox.AutoSize = true;
      this.openOutputDirectoryAfterExportCheckBox.Checked = true;
      this.openOutputDirectoryAfterExportCheckBox.CheckState = System.Windows.Forms.CheckState.Checked;
      this.openOutputDirectoryAfterExportCheckBox.Location = new System.Drawing.Point(740, 220);
      this.openOutputDirectoryAfterExportCheckBox.Name = "openOutputDirectoryAfterExportCheckBox";
      this.openOutputDirectoryAfterExportCheckBox.Size = new System.Drawing.Size(184, 17);
      this.openOutputDirectoryAfterExportCheckBox.TabIndex = 25;
      this.openOutputDirectoryAfterExportCheckBox.Text = "Open output directory after export";
      this.openOutputDirectoryAfterExportCheckBox.UseVisualStyleBackColor = true;
      // 
      // ExportForm
      // 
      this.AutoScaleDimensions = new System.Drawing.SizeF(6F, 13F);
      this.AutoScaleMode = System.Windows.Forms.AutoScaleMode.Font;
      this.ClientSize = new System.Drawing.Size(1026, 511);
      this.Controls.Add(this.openOutputDirectoryAfterExportCheckBox);
      this.Controls.Add(this.label14);
      this.Controls.Add(this.copyOutputPathToClipboardButton);
      this.Controls.Add(this.label13);
      this.Controls.Add(this.label12);
      this.Controls.Add(this.outputPathErrorLabel);
      this.Controls.Add(this.inputFileErrorLabel);
      this.Controls.Add(this.outputDirectoryLabel);
      this.Controls.Add(this.label10);
      this.Controls.Add(this.label11);
      this.Controls.Add(this.label8);
      this.Controls.Add(this.label9);
      this.Controls.Add(this.helpButton);
      this.Controls.Add(this.exportButton);
      this.Controls.Add(this.label7);
      this.Controls.Add(this.selectOutputPathButton);
      this.Controls.Add(this.ouputPathTextBox);
      this.Controls.Add(this.label6);
      this.Controls.Add(this.label5);
      this.Controls.Add(this.label4);
      this.Controls.Add(this.label3);
      this.Controls.Add(this.label2);
      this.Controls.Add(this.label1);
      this.Controls.Add(this.selectCadInputFileButton);
      this.Controls.Add(this.cadFileInputTextBox);
      this.Icon = ((System.Drawing.Icon)(resources.GetObject("$this.Icon")));
      this.Name = "ExportForm";
      this.Text = "Dotviewer CAD Export";
      this.Load += new System.EventHandler(this.ExportFormLoad);
      this.ResumeLayout(false);
      this.PerformLayout();

    }

    private System.Windows.Forms.Label label14;
    private System.Windows.Forms.Button copyOutputPathToClipboardButton;
    private System.Windows.Forms.Label label13;
    private System.Windows.Forms.Label label12;
    private System.Windows.Forms.Label outputPathErrorLabel;
    private System.Windows.Forms.Label inputFileErrorLabel;
    private System.Windows.Forms.Label outputDirectoryLabel;
    private System.Windows.Forms.Label label10;
    private System.Windows.Forms.Label label11;
    private System.Windows.Forms.Label label9;
    private System.Windows.Forms.Label label8;
    private System.Windows.Forms.Button helpButton;
    private System.Windows.Forms.Button exportButton;
    private System.Windows.Forms.TextBox ouputPathTextBox;
    private System.Windows.Forms.Button selectOutputPathButton;
    private System.Windows.Forms.Label label7;
    private System.Windows.Forms.Label label6;
    private System.Windows.Forms.Label label5;
    private System.Windows.Forms.Label label4;
    private System.Windows.Forms.Label label3;
    private System.Windows.Forms.Label label2;
    private System.Windows.Forms.Label label1;
    private System.Windows.Forms.Button selectCadInputFileButton;
    private System.Windows.Forms.TextBox cadFileInputTextBox;

    #endregion

    private System.Windows.Forms.CheckBox openOutputDirectoryAfterExportCheckBox;
  }
}