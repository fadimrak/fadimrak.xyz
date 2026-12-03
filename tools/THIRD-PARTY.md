# Tools on fadimrak.xyz

The site serves the contents of `tools/vendor/` as static files. The directory
and six small tool interfaces are authored in `tools.js` and `workbench.js`.
The four full editors have a matching palette in `vendor-theme.css` and keep
their upstream editing controls.

| Tool | Upstream source |
|---|---|
| Ascify | [sthpenguin/ascify at 985c731](https://github.com/sthpenguin/ascify/tree/985c731ae05ce4474e8a5379c8e031cbd3c37414) |
| miniPaint | [viliusle/miniPaint at 2f3bd15](https://github.com/viliusle/miniPaint/tree/2f3bd1510303371a0f26baab796bb4571e081cb9) |
| SVGOMG | [jakearchibald/svgomg at f925656](https://github.com/jakearchibald/svgomg/tree/f925656d40a507c512bf95ee14ad16445a4ad3ed) |
| LOOPY | [ncase/loopy v1.1 at 2d8e13f](https://github.com/ncase/loopy/tree/2d8e13f0a006f4024f27ad1712d7f9c2c1ad7cd9/v1.1) |
| JSON Editor | [josdejong/jsoneditor 10.4.2](https://www.npmjs.com/package/jsoneditor/v/10.4.2) |
| QR Code Generator | [nayuki/QR-Code-generator at 9a217d4](https://github.com/nayuki/QR-Code-generator/tree/9a217d443937f60cc56c1458c39a211d7f2d3af5/typescript-javascript) |
| PDF Tools | [Hopding/pdf-lib 1.17.1](https://www.npmjs.com/package/pdf-lib/v/1.17.1) |
| Word Converter | [mammoth.js 1.12.3](https://www.npmjs.com/package/mammoth/v/1.12.3) and [DOMPurify 3.4.4](https://www.npmjs.com/package/dompurify/v/3.4.4) |
| ZIP Tools | [Stuk/jszip 3.10.1](https://www.npmjs.com/package/jszip/v/3.10.1) |
| Convert-it | [acchuang/convert-it at 6bbf09a](https://github.com/acchuang/convert-it/tree/6bbf09af53ac6481ad658643ff31acf953a5fab5) |

Each bundled editor or library retains its upstream notices. The LOOPY demo
assets have additional credits in the editor and its bundled upstream README.
The SVGOMG sample car credits Onsemeliot in the SVG's public-domain metadata.

## Static builds

- Build Ascify with its Vite base set to `/tools/vendor/ascify/`. A physical
  `about/index.html` serves its About route on GitHub Pages.
- Use the upstream miniPaint bundle and LOOPY v1.1 files. Build SVGOMG with
  its normal gulp build and remove the analytics bootstrap from the generated
  HTML, keeping the application version assignment.
- Build Convert-it from its upstream library with the adapter and Vite config
  in `tools/src/`. Copy the adapter into the upstream root as `engine.ts`.
  Point the default font paths in `lib/pdf-layout.ts`,
  `lib/image-converters.ts`, and `lib/audio-video-converters.ts` at
  `/tools/vendor/convert/fonts/` and set the conversion worker to
  `{ type: 'module' }`. Build with Vite 6.4.3. Serve the resulting engine,
  chunks, fonts, OCR data and codecs alongside the single-thread media core.
  The module worker loads the ESM core. Update the upstream
  `FFMPEG_CORE_SHA256['ffmpeg-core.js']` value to
  `67a48f11645f85439f3fde4f2119042c16b374b910206b7a7a24f342e28dcae3`.

## FFmpeg WebAssembly

The media core contains the unmodified ESM files from
[`@ffmpeg/core@0.12.10`](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10)
under [GPL-2.0-or-later](vendor/convert/ffmpeg/COPYING.GPLv2).
The [source and build recipe for this release](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v12.15)
include the [Dockerfile](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/v12.15/Dockerfile)
that pins the FFmpeg and codec sources and the scripts used to compile them.
