// Jest transformer for dependencies that ship only ES modules (midtown): esbuild turns them into CommonJS.
const { transformSync } = require('esbuild');

module.exports = {
  process(source, filename) {
    const { code, map } = transformSync(source, {
      format: 'cjs',
      target: 'node22',
      sourcefile: filename,
      sourcemap: 'inline',
    });
    return { code, map };
  },
};
