import path from "path";
import archiver, {ArchiverOptions} from "archiver";
import archiverZipEncrypted from "archiver-zip-encrypted";
import fs from "fs";

/**
 * Zips the given directory.
 *
 * Note: password protection isn't supported.
 *
 * @see https://stackoverflow.com/a/51518100
 * @see https://stackoverflow.com/questions/15641243/need-to-zip-an-entire-directory-using-node-js
 *
 * @param   sourceDir           directory to be zipped
 * @param   outputDir           full output path of zip including the name of zipped file, e.g. to output zip in the current directory, it would be "./zippedDirectory.zip"
 * @param   compressionLevel    compression level (for zlib that is used to zip the file; number between 0 and 9, 0 = store only /fastest/, 9 = best compression /slowest/)
 */
export function zipDirectory (sourceDir: string, outputDir: string, compressionLevel = 9)
{
  const archive = archiver ("zip",
    {
      zlib:
        {
          level: compressionLevel ,
        },
    });

  const stream = fs.createWriteStream (path.resolve(outputDir));

  return new Promise((resolve, reject) =>
  {
    archive
      .directory(path.resolve(sourceDir), false)
      .on("error", err => reject(err))
      .pipe(stream);

    stream.on("close", () => resolve());
    archive.finalize();
  });
}

// FIXME uncomment
// register format for archiver
archiver.registerFormat("zip-encrypted", archiverZipEncrypted);

// create archive and specify method of encryption and password

type ZipEncryptedArchiverOptions = ArchiverOptions &
  {
    password: string,
    encryptionMethod: "aes256" | "zip20",
  };

/*
zipDirectoryWithPassword({
sourceDir: "E:/rychle_poznamky/",
outputDir: "E:/useful_files/passworded.zip",
password: "fuck",
}).then ((res) =>
         {
  console.log("done");
});


zipDirectory("E:/rychle_poznamky/", "E:/useful_files/nonpassworded.zip");
 */

export function zipDirectoryWithPassword (
  {
    sourceDir,
    outputDir,
    compressionLevel = 9,
    encryptionMethod = "zip20",
    password,
  }:
    {
      sourceDir: string,
      outputDir: string,
      compressionLevel?: number,
      password: string,
      encryptionMethod?: "aes256" | "zip20",
    })
{
  if (!password)
  {
    console.warn("No password given, using standard zipping method.");

    return zipDirectory (sourceDir, outputDir, compressionLevel);
  }

  const options: ZipEncryptedArchiverOptions =
    {
      zlib:
        {
          level: compressionLevel ,
        },

      encryptionMethod: encryptionMethod,
      password: password,
    };

  // @ts-ignore archiver doesn't know about zip-encrypted
  const archive = archiver ("zip-encrypted", options);

  const stream = fs.createWriteStream (outputDir);

  return new Promise((resolve, reject) =>
  {
    archive
      .directory(sourceDir, false)
      .on("error", err => reject(err))
      .pipe(stream);

    stream.on("close", () => resolve());
    archive.finalize();
  });
}

export function testZip()
{
  zipDirectory("E:/rychle_poznamky/", "E:/useful_files/nonpassworded.zip").then ((res) =>
  {
    console.log("done");
  }).catch (err => console.error (err));
}

export function testPasswordZip()
{
  zipDirectoryWithPassword({
    sourceDir: "E:/rychle_poznamky/",
    outputDir: "E:/useful_files/passworded.zip",
    password: "fuck",
  }).then ((res) =>
  {
    console.log("done");
  }).catch (err => console.error (err));
}

if (typeof window !== "undefined")
{
  // @ts-ignore
  window.testZip = testZip;
  // @ts-ignore
  window.testPasswordZip = testPasswordZip;
}

