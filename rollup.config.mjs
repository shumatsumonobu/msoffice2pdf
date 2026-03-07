/**
 * Rollup configuration for msoffice2pdf.
 *
 * Produces two bundles from a single TypeScript entry point:
 * - ESM  (dist/build.esm.js)    — for `import` / bundlers
 * - CJS  (dist/build.common.js) — for `require()` / Node.js
 *
 * Type declarations (.d.ts) are emitted to the `types/` directory
 * by rollup-plugin-typescript2, controlled via tsconfig.json.
 */

import typescript from 'rollup-plugin-typescript2';
import terser from '@rollup/plugin-terser';
import json from '@rollup/plugin-json';
import commonjs from '@rollup/plugin-commonjs';
import {nodeResolve} from '@rollup/plugin-node-resolve';
import {builtinModules} from 'module';
import {readFileSync} from 'fs';

// Read output paths (main / module) from package.json so they stay in sync.
const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'));

export default {
  // Exclude Node.js built-in modules (fs, path, etc.) from the bundle.
  external: builtinModules,

  input: './src/index.ts',

  plugins: [
    // Compile TypeScript and emit .d.ts declarations to types/.
    typescript({
      tsconfig: 'tsconfig.json',
      useTsconfigDeclarationDir: true,
    }),

    // Minify output for smaller package size.
    terser(),

    // Allow importing .json files.
    json(),

    // Convert CommonJS dependencies to ESM for bundling.
    commonjs(),

    // Resolve third-party modules from node_modules (glob, tmp, etc.).
    nodeResolve({
      mainFields: ['module', 'main'],
    }),
  ],

  output: [
    // ESM bundle — used by bundlers and `import` statements.
    {
      format: 'esm',
      file: pkg.module,
    },
    // CJS bundle — used by `require()` in Node.js.
    {
      format: 'cjs',
      file: pkg.main,
    },
  ],

  watch: {
    exclude: 'node_modules/**',
    include: 'src/**',
  },
};
