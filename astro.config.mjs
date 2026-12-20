// @ts-check
import { defineConfig } from 'astro/config';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';

// While developing, the downloads (MP3s, stems: files/, see scripts/files.mjs)
// are served at /_files, the way public.plausiblestrangers.com serves them for real:
// with byte ranges (seeking in the stems needs them) and open CORS.
const FILES = new URL('./files/', import.meta.url).pathname;
const TYPES = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.zip': 'application/zip', '.wav': 'audio/wav' };
/** @type {import('vite').Plugin} */
const devFiles = {
  name: 'dev-files',
  configureServer(server) {
    server.middlewares.use('/_files', (req, res, next) => {
      const path = normalize(join(FILES, decodeURIComponent((req.url ?? '').split('?')[0])));
      if (!path.startsWith(FILES) || !existsSync(path) || !statSync(path).isFile()) return next();
      const size = statSync(path).size;
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', TYPES[extname(path)] ?? 'application/octet-stream');
      const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
      if (range) {
        const start = range[1] ? Number(range[1]) : size - Number(range[2]);
        const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
        res.setHeader('Content-Length', end - start + 1);
        createReadStream(path, { start, end }).pipe(res);
      } else {
        res.setHeader('Content-Length', size);
        createReadStream(path).pipe(res);
      }
    });
  },
};

// https://astro.build/config
export default defineConfig({
  // The real domain: used for absolute URLs in social previews.
  // (GitHub Pages serves it via public/CNAME.)
  site: 'https://plausiblestrangers.com',
  devToolbar: { enabled: false },
  // songs that moved (library → a record, or between records): their old addresses
  // keep working, as small pages that send you on
  redirects: {
    ...Object.fromEntries(
      Object.entries({
        'we-leave-as-noise': ['neon-tuxedo', 'clarinet-clash', 'don-t-fix-it', 'bite-the-voltage', 'we-leave-as-noise', 'je-suis-un-accident', 'i-just-dance-like-one', 'almost-the-same', 'les-choses-bougent', 'intimate-interference', 'everything-looks-like-you', 'pull-me-tight', 'seven-beautiful-errors', 'a-little-out-of-place', 'incorrectly-correct', 'spatio-temporal-dissonance', 'dance-instructions-for-nobody'],
        probably: ['almost-together', 'fields-of-gold', 'i-remember-you', 'the-other-side-of-here-2', 'two-incompatible-realities', 'my-shadow-has-a-double'],
      }).flatMap(([record, songs]) => songs.map((s) => [`/library/${s}`, `/records/${record}/${s}/`])),
    ),
    '/library/everybody-looks-better-in-the-dark': '/records/everybody-looks-better-in-the-dark/everybody-looks-better-in-the-dark/',
    '/library/steal-this-model-1': '/records/steal-this-model/steal-this-model-red/',
    '/library/steal-this-model-2': '/records/steal-this-model/steal-this-model-blue/',
    '/library/steal-this-model-4': '/records/steal-this-model/steal-this-model-green/',
    '/library/the-distance-between-us-was-warm-1': '/records/probably/the-distance-between-us/',
    '/records/we-leave-as-noise/ah': '/library/ah/',
    '/library/a-slight-mispronunciation': '/records/we-leave-as-noise/almost-the-same/',
    '/records/we-leave-as-noise/a-slight-mispronunciation': '/records/we-leave-as-noise/almost-the-same/',
    '/library/a-little-out-of-place-1': '/records/we-leave-as-noise/a-little-out-of-place/',
    '/records/we-leave-as-noise/a-little-out-of-place-1': '/records/we-leave-as-noise/a-little-out-of-place/',
    '/library/tch-variant-1': '/records/we-leave-as-noise/tch-1/',
    '/records/probably/violence-mecanique': '/records/we-leave-as-noise/violence-mecanique/',
    '/records/probably/the-door': '/records/the-door/the-door/',
    '/records/probably/hypnotic-euphoria-version-2': '/library/hypnotic-euphoria-version-2/',
    '/records/probably/distorted-bass-loop': '/library/distorted-bass-loop/',
    '/records/probably/spatio-temporal-dissonance': '/records/we-leave-as-noise/spatio-temporal-dissonance/',
    '/records/probably/shadows-collide': '/library/shadows-collide/',
  },
  prefetch: { prefetchAll: true },
  vite: { plugins: [devFiles] },
});
