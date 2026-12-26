const { build } = require('esbuild');
const { argv } = require('process');
const fnRoot = 'src/functions';

const [fnName, fnScope] = argv.slice(2, 4);

async function go() {
  // Every function is bundled behind the same tracing wrapper (src/util/telemetry), which is
  // imported first so its HTTP instrumentation is in place before any client library loads.
  const options = {
    stdin: {
      contents: [
        `import { withTelemetry } from './src/util/telemetry';`,
        `import { handler as functionHandler } from './${fnRoot}/${fnScope}/${fnName}';`,
        `export const handler = withTelemetry(${JSON.stringify(fnName)}, functionHandler);`,
      ].join('\n'),
      resolveDir: __dirname,
      sourcefile: `${fnName}.entry.ts`,
      loader: 'ts',
    },
    outfile: 'dist/app.js',
    minify: true,
    bundle: true,
    platform: 'node',
    target: 'node26',
    sourcemap: true,
    sourcesContent: false,
    metafile: false,
    tsconfig: 'tsconfig-build.json',
  };

  const d1 = Date.now();
  await build(options);
  const d2 = Date.now();
  console.log(`esbuild completed in ${d2 - d1}ms`);
}

go();
