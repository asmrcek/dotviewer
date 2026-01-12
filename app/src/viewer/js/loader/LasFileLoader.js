import {LaszFileLoader} from "./LaszFileLoader.js";
import {LaszUtils} from "../utils/LaszUtils.js";

////////////////////////////////////////////////////////////////////////////////

/**
 * Loader that is able to read LAS files (parse header, read points, ...).
 */
class LasFileLoader extends LaszFileLoader
{
  /**
   * @param {ArrayBuffer} laszFileArrayBuffer   array buffer with contents of LAS/LAZ file
   * @param {number}      version               LAS/LAZ file version as two-digit
   * @param {string}      versionAsString       LAS/LAZ file version in the usual format like "1.3"
   * @param {number}      formatId              storage format of points in the LAS/LAZ file
   * @param {boolean}     isCompressed          TRUE for LAZ files, FALSE for LAS
   */
  constructor ({laszFileArrayBuffer, version, versionAsString, formatId, isCompressed})
  {
    super ({laszFileArrayBuffer, version, versionAsString, formatId, isCompressed});

    /**
     * Counter how many points have been read from the file so far.
     * All these points were not necessarily returned, some of these may have
     * been skipped.
     *
     * @type {number}
     */
    this.cntPointsReadSoFar = null;
  }

  open ()
  {
    // no need to do anything, resolve right away
    return new Promise ((resolve, reject) =>
    {
      // note: I'm not sure whether the setTimeout with 0 is necessary here,
      // it's the known trick for ensuring that the action happens right away,
      // but after the things that "should happen now"
      setTimeout (resolve, 0);
    });
  }

  getHeader ()
  {
    return new Promise ((resolve, reject) =>
    {
      setTimeout (() =>
      {
        // save header into member variable on each method invocation
        this.header = LaszUtils.parseLASHeader (this.laszFileArrayBuffer);

        this.cntPointsReadSoFar = 0;

        resolve (this.header);
      }, 0);
    });
  }

  readData (pointsCount, skip)
  {
    return new Promise ((resolve, reject) =>
    {
      setTimeout (() =>
      {
        const header = this.header;

        ///////////////////////////////////
        // SAFETY CHECKS
        ///////////////////////////////////

        if (!header)
        {
          return reject (new Error ("LAS error: Cannot start reading data till a header request is issued."));
        }

        ///////////////////////////////////
        // CASE: INCLUDE EACH POINT
        ///////////////////////////////////

        if (skip <= 1)
        {
          const start = header.pointsOffset + (this.cntPointsReadSoFar * header.pointsStructSize);

          pointsCount = Math.min (pointsCount, header.pointsCount - this.cntPointsReadSoFar);

          const end = start + pointsCount * header.pointsStructSize;

          this.cntPointsReadSoFar += pointsCount;

          /**
           * @type {LaszLoader_readInfo}
           */
          const readDataInfo =
            {
              // we don't skip any points, so we can just copy the entire
              // portion of the LAS file buffer
              buffer: this.laszFileArrayBuffer.slice (start, end),
              pointsCount: pointsCount,
              hasMoreData: (this.cntPointsReadSoFar + pointsCount) < header.pointsCount,
            };

          resolve (readDataInfo);
        }
        ///////////////////////////////////
        // CASE: INCLUDE EACH SKIP-TH POINT
        ///////////////////////////////////
        else
        {
          // Note: Very similar to code in read method
          // of LAZ worker (LazFileDecompressorWorker.js)

          const pointsToRead = Math.min (pointsCount * skip, header.pointsCount - this.cntPointsReadSoFar);
          const bufferSize = Math.ceil (pointsToRead / skip);

          const pointBufferUint8View = new Uint8Array (bufferSize * header.pointsStructSize);

          let cntPointsRead = 0;
          for (let i = 0; i < pointsToRead; i++)
          {
            if (i % skip === 0)
            {
              const start = header.pointsOffset + this.cntPointsReadSoFar * header.pointsStructSize;
              const curPointViewUint8 = new Uint8Array (this.laszFileArrayBuffer, start, header.pointsStructSize);

              pointBufferUint8View.set (curPointViewUint8, cntPointsRead * header.pointsStructSize);

              cntPointsRead++;
            }

            this.cntPointsReadSoFar++;
          }

          /**
           * @type {LaszLoader_readInfo}
           */
          const readDataInfo =
            {
              buffer: pointBufferUint8View.buffer,
              pointsCount: cntPointsRead,
              hasMoreData: this.cntPointsReadSoFar < header.pointsCount,
            };

          resolve (readDataInfo);
        }
      }, 0);

    });
  }

  close ()
  {
    return new Promise ((resolve, reject) =>
    {
      this.laszFileArrayBuffer = null;

      setTimeout (resolve, 0);
    });
  }
}

export {LasFileLoader};