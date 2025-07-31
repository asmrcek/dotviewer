import path from "path";
import fse from "fs-extra";
import spawnAsync from "await-spawn";
import {__CONVERTER_APP_INFO__} from "../../globals";
import {
  ConverterAppInfo,
  DotconverterCompilationTarget
} from "../../../utils/types";
import {SpawnOptions} from "child_process";
import {
  convlog,
  logActionEnd,
  logActionStart
} from "../../other/logging/converterLogging";

////////////////////////////////////////////////////////////////////////////////

/**
 * Converter of point clouds into runtime format suitable for 3D viewer app.
 */
class PointCloudConverter
{

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    // empty
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  /**
   * Converts a point cloud via C++ converter program into runtime format
   * suitable for 3D viewer app. This function is mainly a "wrapper" around
   * the C++ converter program.
   *
   * It's better if you don't call this method directly and rather invoke it
   * from the main Converter class (Converter.convertModel() ), since PointCloudConverter
   * doesn't create model manifest file (which is necessary for model to load
   * in our 3D viewer app).
   *
   * The method doesn't return anything, since it's not possible - converted
   * point cloud consists of MANY files (hundreds/thousands/even more). All its
   * output is written to the disk.
   *
   * @see Converter#convertModel
   */
  async convertPointCloud (
    {
      converterProgramPath,
      pointCloudInputFilepath,
      outputDirectory,
      columnFormatValue,
    }:
      {
        /**
         * Path to the C++ converter program that we use to convert point clouds.
         */
        converterProgramPath: string,

        /**
         * Path to the input (source) point cloud that will be converted.
         */
        pointCloudInputFilepath: string,

        /**
         * The C++ converter program will output to this directory.
         */
        outputDirectory: string,

        /**
         * Only when input point cloud isn't LAS/LAZ (to be more precise, only
         * if output format is BINARY, which is equal condition - see the code
         * of the function, the part where output format is resolved).
         */
        columnFormatValue?: string,
      })
  {
    ////////////////////////////////////////////
    // SAFETY CHECKS
    ////////////////////////////////////////////

    if (!converterProgramPath || !fse.existsSync(converterProgramPath))
    {
      const errMsg = `Path to point cloud converter program not specified or it doesn't exist. Received '${converterProgramPath}'.`;

      convlog.error(errMsg);
      throw new Error (errMsg);
    }

    if (!pointCloudInputFilepath || !fse.existsSync(pointCloudInputFilepath))
    {
      const errMsg = `Path to input point cloud file not specified or it doesn't exist. Received '${pointCloudInputFilepath}'.`;

      convlog.error(errMsg);
      throw new Error (errMsg);
    }

    ////////////////////////////////////////////

    await logActionStart (convlog, "pointcloud_model_creation", "Point cloud model creation");

    ////////////////////////////////////////////
    // ENSURE OUTPUT DIRECTORY
    ////////////////////////////////////////////

    // Ensure that output directory for point cloud data exists and is empty.

    try
    {
      await fse.emptyDir (outputDirectory)
    }
    catch (err)
    {
      const errorMsg = `Cannot ensure that output directory '${outputDirectory}' for point cloud conversion exists and is empty.`;

      convlog.error (errorMsg);

      throw new Error (err);
    }

    ////////////////////////////////////////////
    // DETERMINE OUTPUT FILES FORMAT
    ////////////////////////////////////////////

    // Find out output format of the converter point cloud. We make an
    // assumption here that if point cloud is LAS/LAZ, the user wants it also
    // as LAS/LAZ when converted. If point cloud is any other format, we use
    // binary format (since using LAS/LAZ doesn't make sense in that case).

    // TODO we can use point cloud file format type or something for this instead of string
    let convertedFilesFormat: string;
    if (/\.las$/.test (pointCloudInputFilepath))
    {
      convertedFilesFormat = "LAS";
    }
    else if (/\.laz$/.test (pointCloudInputFilepath))
    {
      convertedFilesFormat = "LAZ";
    }
    else
    {
      convertedFilesFormat = "BINARY";
    }

    const isBinary = (convertedFilesFormat === "BINARY");

    ////////////////////////////////////////////
    // GENERATING ARGUMENTS FOR CONVERTER
    ////////////////////////////////////////////

    // Now we need to generate appropriate arguments for the converter program.

    let outputAttributesAsString: string;
    if (isBinary)
    {
      const outputAttributesArr: string[] = [];

      // A little explanation how C++ converter works:
      // -f argument (alias --input-format) specifies layout of columns in source
      // point cloud file, i.e. which attributes are stored where.
      // For example, "xyzrgb" means that source point cloud
      // has x stored at 1st column, y at 2nd column, ..., r at 4th column etc.
      // However, it DOES NOT specify which attributes will be present in the
      // converted point cloud! An argument which does that is -a, alias --output-attributes.
      // If you don't specify -a, converter program will assume that output
      // attributes are POSITION_CARTESIAN and RGB.

      // So if your point cloud has layout of "xyzi" but you omit the -a, the
      // converted point cloud WILL NOT contain POSITION_CARTESIAN and INTENSITY
      // attributes like you would maybe expect. It would contain POSITION_CARTESIAN
      // and RGB (actually COLOR_PACKED, but that's equivalent to RGB)!
      // Moreover, the converter program doesn't do any safety checks of input
      // layout against output attributes, so it's easy to fuck things up.
      // (more on fucking up later)

      // In other words: -f tells the converter program how to parse input, i.e.
      // where to find x, y, z (position); where to find X, Y, Z (normal);
      // where to find r, g, b (color); where to find i (intensity).
      // If some of the attribute field isn't present in the -f, a point will receive
      // default value (see XYZPointReader.hpp, readNextPoint()), which is
      // 0 for x, y, z, X, Y, Z, i and 255 for r, g, b fields.
      // So, each point in converter program has values for ALL fields
      // regardless of the -f column layout format! The column layout format
      // is still important of course, if you specify it wrongly, you will be
      // fucked up. For example, if real layout is "XYZxyzrgb" but you specify
      // layout as "xyzXYZrgb", the converter program will mistakenly parse
      // first three columns as position. In the end, you will end with fucked up
      // point cloud, since point position's will actually contain values of
      // normals, and point normals will contain values of positions.

      // -a tells the converter which of the point's attributes will be actually
      // written into converted point cloud. Now, examplee how you can
      // fuck up:

      // Suppose real layout format is "xyzrgb", and you also pass this format
      // as -f. You specify output attributes -a as "NORMAL".
      // The result: you're fucked, point cloud has correct positions, but it
      // contains "dummy" normals (all normals have default values, i.e. 0), since
      // XYZ wasn't in layout format.

      // So, how to do stuff correctly?
      // It's actually quite easy. You must ensure these conditions:
      // 1) Specify layout format (-f) correctly.
      //    - specified layout format must match the real layout format of the
      //      point cloud source file
      //    - however, if you don't know what some column means or you know what
      //      it means but don't care about that field, you can use "s" in the
      //      format; e.g. "xyzsrgb" means that the 4th column will always be
      //      skipped, like it isn't there
      // 2) Specify output attributes whose ALL fields are present in layout format
      //    - e.g. if you specify "RGB INTENSITY" as output attribute, the layout
      //      format must contain r, g, b, i fields (and also x, y, z
      //      since POSITION_CARTESIAN must be always present)

      // Now, to the main point: we determine output attributes depending on
      // how -f layout format looks.
      // For example, if -f is "xyzsssi", output attributes will
      // be POSITION_CARTESIAN and INTENSITY (we only write INTENSITY to output
      // attributes, since POSITION_CARTESIAN is included automatically, as was
      // already mentioned, see PotreeConverter.cpp, PotreeConverter::prepare() in the source of C++ converter program).
      // If -f is "xyzrgbi", output attributes will be POSITION_CARTESIAN, RGB
      // and INTENSITY.
      // If -f is "xyzssss", output attributes will be POSITION_CARTESIAN.
      // If -f is "xyzXY", output attributes will be POSITION_CARTESIAN. X, Y
      // fields of NORMAL were present in the format, but Z not, so we have
      // incomplete information, so we assume we have fucked up during
      // specification of -f and won't include NORMAL as output attribute.

      // check for RGB
      if (columnFormatValue.includes ("r") && columnFormatValue.includes ("g") && columnFormatValue.includes ("b"))
      {
        outputAttributesArr.push ("RGB");
      }

      // check for NORMAL
      if (columnFormatValue.includes ("X") && columnFormatValue.includes ("Y") && columnFormatValue.includes ("Z"))
      {
        outputAttributesArr.push ("NORMAL");
      }

      // check for INTENSITY
      if (columnFormatValue.includes ("i"))
      {
        outputAttributesArr.push ("INTENSITY");
      }

      // C++ converter program accepts input like "RGB INTENSITY",
      // "NORMAL RGB INTENSITY", "INTENSITY" and similar, i.e. multiple values
      // are delimetered by a single space
      outputAttributesAsString = outputAttributesArr.join (" ");
    }

    const converterProgramArguments =
      [
        pointCloudInputFilepath,
        "-o",
        outputDirectory,
        isBinary ? "-f" : null,
        isBinary ? columnFormatValue : null,

        isBinary ? "--output-attributes" : null,
        isBinary ? outputAttributesAsString : null,

        "--output-format",
        convertedFilesFormat,

        "--overwrite",
      ].filter (arg => arg); // throw out possible nulls

    ////////////////////////////////////////////
    // EXECUTE CONVERSION
    ////////////////////////////////////////////

    // We execute the converter program as a child process using node.js'
    // spawn command.

    try
    {
      convlog.info("\n---");

      convlog.info("The point cloud will now be converted.");

      if (isBinary)
      {
        convlog.info("The following output attributes will be present in the converted point cloud: ", "POSITION_CARTESIAN " + outputAttributesAsString);
      }

      convlog.info("Point cloud converter program will now be executed. You will see its output live (below).");
      convlog.info("---\n");


      const converterChildProcSpawnOpts: SpawnOptions = {};

      // for node.js CLI, we can use .stdio option to see text output of
      // converter program "live" in cmd
      if (__CONVERTER_APP_INFO__.compilationTarget === DotconverterCompilationTarget.node)
      {
        converterChildProcSpawnOpts.stdio = "inherit";
      }

      const converterChildProcPromise = spawnAsync (converterProgramPath, converterProgramArguments, converterChildProcSpawnOpts);
      //const {child: converterChildProc} = spawnAsync (converterProgramPath, converterProgramArguments, converterChildProcSpawnOpts);

      const converterChildProc = converterChildProcPromise.child;

      // for electron desktop app, we need to redirect stdout (and stderr)
      // to the console, using the .stdio option (as we did few lines above
      // for node.js CLI case) wouldn't work
      if (__CONVERTER_APP_INFO__.compilationTarget === DotconverterCompilationTarget.desktop)
      {
        converterChildProc.stdout.on ("data", (data) =>
        {
          // the converter program uses some kind of number formatting that
          // formats long numbers like "126547" into "126 457", however it doesn't
          // separate parts of number with space, it uses some weird character
          // as separator that isn't displayed correctly (at least on my PC), so
          // it's displayed like "126�457". To get rid of that, we replace all
          // occurrences of � character with empty string.
          // (note: if the text contains � char, it means that PC doesn't know
          // what the character is. On PCs that are able to display this char,
          // this our little fix shouldn't fuck up anything since � won't be
          // present)
          convlog.info (data.toString().replace (/�/g, ""));
        });

        converterChildProc.stderr.on ("data", (data) =>
        {
          convlog.error (data.toString());
        });
      }

      await converterChildProcPromise;
    }
    catch (err)
    {
      convlog.error ("Point cloud converter program has encountered an error.");

      throw new Error (err);
    }

    await this._cleanUnnecessaryFiles (outputDirectory);

    convlog.info("\n---");
    convlog.info("Point cloud converter program has finished.");
    convlog.info("---\n");

    const duration = await logActionEnd (convlog, "pointcloud_model_creation");

    convlog.info("\n\n");

    return {
      conversionInfo:
        {
          duration: duration,
        },
    };
  }

  /**
   * Deletes unnecessary files produced by the point cloud converter program.
   *
   * @param outputDirectory   output directory for converter program (the output of conversion was written here)
   */
  private async _cleanUnnecessaryFiles (outputDirectory: string)
  {
    try
    {
      // empty directory, used during the conversion
      await fse.remove (path.join (outputDirectory, "temp"));

      // we don't use this file in Dotviewer, and thus we don't need it
      await fse.remove (path.join (outputDirectory, "sources.json"));
    }
    catch (err)
    {
      convlog.error (`Cannot remove unnecessary files/directories produced by the point cloud converter program. This isn't a big problem. Error: ${err}`);
    }
  }
}

////////////////////////////////////////////////////////////////////////////////

export {PointCloudConverter};
