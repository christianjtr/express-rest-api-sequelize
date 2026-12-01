import { cp, mkdir } from 'node:fs/promises';
import * as esbuild from 'esbuild';

const serve = process.argv.includes('--serve');

await mkdir('dist', { recursive: true });
await cp('index.html', 'dist/index.html');
await cp('src/styles.css', 'dist/styles.css');

const context = await esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/main.js',
  sourcemap: true,
  minify: !serve,
});

if (serve) {
  await context.watch();
  const result = await context.serve({ servedir: 'dist', port: 5173 });
  const host = result.host === '0.0.0.0' ? 'localhost' : result.host;
  console.log(`showcase on http://${host}:${result.port}`);
} else {
  await context.rebuild();
  await context.dispose();
}
