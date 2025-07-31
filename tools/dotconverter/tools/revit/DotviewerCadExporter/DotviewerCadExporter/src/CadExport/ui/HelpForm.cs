using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Data;
using System.Drawing;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace DotviewerCadExporter.src.CadExport.ui
{
  public partial class HelpForm : Form
  {
    public HelpForm()
    {
      InitializeComponent();
    }

    /// <summary>
    /// Prevents disposal of the form, just hides it. This allows to open and hide the Help multiple times.
    /// </summary>
    /// <param name="sender"></param>
    /// <param name="e"></param>
    private void Help_FormClosing(object sender, FormClosingEventArgs e)
    {
      this.Hide();
      e.Cancel = true;    // Do not close the form.
    }
  }
}
