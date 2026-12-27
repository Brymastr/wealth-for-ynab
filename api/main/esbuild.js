const { build } = require('esbuild');

// Bundles the whole API into one file, dist/app.js, for the one API Lambda (ApiFunction in template.yml).
// The tracing wrapper (src/util/telemetry) is imported first so its HTTP instrumentation is in place before any
// client library loads; src/router.ts then picks the handler for each request's route.
//
// The AWS SDK is bundled rather than taken from the Lambda runtime: esbuild keeps only the clients and code
// the app uses, and the version stays the one the tests ran with.

async function go() {
  const options = {
    stdin: {
      contents: [
        `import { withTelemetry } from './src/util/telemetry';`,
        `import { handler as router } from './src/router';`,
        `export const handler = withTelemetry('api', router);`,
      ].join('\n'),
      resolveDir: __dirname,
      sourcefile: 'app.entry.ts',
      loader: 'ts',
    },
    outfile: 'dist/app.js',
    minify: true,
    bundle: true,
    platform: 'node',
    target: 'node26',
    sourcemap: true,
    sourcesContent: false,
    metafile: process.argv.includes('--metafile'),
    tsconfig: 'tsconfig-build.json',
  };

  const d1 = Date.now();
  const result = await build(options);
  const d2 = Date.now();
  console.log(`esbuild completed in ${d2 - d1}ms`);
  if (result.metafile) require('fs').writeFileSync('dist/meta.json', JSON.stringify(result.metafile));
}

go().catch(error => {
  console.error(error);
  process.exit(1);
});
