import sharp from "sharp";
import {performance} from "perf_hooks";

////////////////////////////////////////////////////////////////////////////////

// FIXME !!!!!
// (was moved to orto explorer project, so this file is no longer accurate)

// Example of using "sharp" library to generate DZI image pyramid from TIFF file. (https://sharp.pixelplumbing.com)
// We can use the library instead of Intel HD View utils, which do not permit commercial use.
// TODO tune settings like overlap etc., now it seems a LOT of images were generated, try some setting closer to how HD View utils do that

//const input = "C:\\projects\\web\\job\\komin\\geotiffs\\old_komin_tiffs\\IR_SMB_komin.tif";

// const inputs =
//   [
//     String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/kamenicky_senov_drawing_n.png`,
//     String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/kamenicky_senov_drawing_ne.png`,
//     String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/kamenicky_senov_drawing_e.png`,
//     String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/kamenicky_senov_drawing_se.png`,
//     String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/kamenicky_senov_drawing_s.png`,
//     String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/kamenicky_senov_drawing_sw.png`,
//     String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/kamenicky_senov_drawing_w.png`,
//     String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/kamenicky_senov_drawing_nw.png`,
//   ];
//
// const outputs =
//   [
//     'C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/hierarchical_images/kamenicky_senov_drawing_n.dz',
//     'C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/hierarchical_images/kamenicky_senov_drawing_ne.dz',
//     'C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/hierarchical_images/kamenicky_senov_drawing_e.dz',
//     'C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/hierarchical_images/kamenicky_senov_drawing_se.dz',
//     'C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/hierarchical_images/kamenicky_senov_drawing_s.dz',
//     'C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/hierarchical_images/kamenicky_senov_drawing_sw.dz',
//     'C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/hierarchical_images/kamenicky_senov_drawing_w.dz',
//     'C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/hierarchical_images/kamenicky_senov_drawing_nw.dz',
//   ];

const inputs =
  [
    String.raw`C:/projects/web/job/komin/geotiffs/makro_kv/drawing_images/makro_kv_drawing.png`,
    //String.raw`C:/projects/web/job/komin/geotiffs/makro_kv/failures_images/makro_kv_failures.png`,
  ];

const outputs =
  [
    'C:/projects/web/job/komin/geotiffs/makro_kv/drawing_images/hierarchical_images/makro_kv_drawing.dz',
    //'C:/projects/web/job/komin/geotiffs/makro_kv/failures_images/hierarchical_images/makro_kv_failures.dz',
  ];


// watch out, if it's TIFF and we convert to PNG, we wont have transparency..
//const input = String.raw`C:/projects/web/job/komin/geotiffs/kamenicky_senov/rgb_images/tiffs/kamenicky_senov_rgb_n.tif`;



for (let i = 0; i < inputs.length; i++)
{
  const start = performance.now();

  sharp(inputs[i])
  // important!
  //.ensureAlpha()

    .limitInputPixels(false)
    //.flatten()
    .png({
      //adaptiveFiltering: true,
      //progressive: true,
    })
    //.jpeg()
    .tile()
    // will create "komin.dzi" (actually a XML file) and "komin_files" in the test directory
    //.toFile('C:\\projects\\web\\job\\komin\\geotiffs\\old_komin_tiffs\\test\\komin.dz')
    //.toFile('C:/projects/web/job/komin/geotiffs/kamenicky_senov/drawing_images/sharp/kamenicky_senov_drawing_n.dz')
    .toFile(outputs[i])
    //.toFile('C:/projects/web/job/komin/geotiffs/kamenicky_senov/rgb_images/sharp/kamenicky_senov_rgb_n.dz')
    .then(info => {
      console.log("ok");

      const duration = performance.now() - start;

      console.log(`Converted in: ${(duration / 1000).toFixed(1)}s`);
      console.log(info);
    })
    .catch(err => {
      console.error (err);
    });
}


