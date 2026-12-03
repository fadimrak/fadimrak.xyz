const prefix = '/tools/vendor/convert';

export default {
  base: './',
  define: {
    'process.env.NEXT_PUBLIC_ASSET_BASE': JSON.stringify(`${prefix}/wasm`),
    'process.env.NEXT_PUBLIC_OCR_BASE': JSON.stringify(`${prefix}/ocr`),
    'process.env.NEXT_PUBLIC_FFMPEG_BASE_URL': JSON.stringify(`${prefix}/ffmpeg`),
    'process.env.NEXT_PUBLIC_FFMPEG_MT_BASE_URL': 'undefined',
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: 'engine.ts',
      preserveEntrySignatures: 'strict',
      output: { entryFileNames: 'engine.js' },
    },
  },
  worker: { format: 'es' },
};
