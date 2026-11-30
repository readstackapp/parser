import {defineConfig} from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'node',
  // matches .node-version
  target: 'node24.22.2',
  dts: true,
  sourcemap: true,
})
