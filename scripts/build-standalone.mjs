import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const rootDir = path.resolve(import.meta.dirname, '..');
const tmpDir = path.join(rootDir, '.standalone-tmp');
const outDir = path.join(rootDir, 'standalone');
const outFile = path.join(outDir, 'index.html');

function optimizeImageToDataUri(filePath, isHero) {
  const maxWidth = isHero ? '1100x>' : '720x>';
  const quality = isHero ? '78' : '76';
  const optimizedBuffer = execFileSync(
    'convert',
    [filePath, '-resize', maxWidth, '-strip', '-quality', quality, 'jpg:-'],
    { maxBuffer: 10 * 1024 * 1024 },
  );
  return `data:image/jpeg;base64,${optimizedBuffer.toString('base64')}`;
}

async function run() {
  fs.rmSync(tmpDir, { recursive: true, force: true });

  await build({
    root: rootDir,
    mode: 'production',
    configFile: false,
    logLevel: 'warn',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir: tmpDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      minify: 'esbuild',
      rollupOptions: {
        input: path.join(rootDir, 'src', 'main.tsx'),
        output: {
          format: 'iife',
          name: 'Bila2BakehouseApp',
          inlineDynamicImports: true,
          entryFileNames: 'app.js',
          assetFileNames: 'style[extname]',
        },
      },
    },
  });

  const tmpFiles = fs.readdirSync(tmpDir);
  const cssFile = tmpFiles.find((name) => name.endsWith('.css'));
  const jsFile = tmpFiles.find((name) => name.endsWith('.js'));

  if (!cssFile || !jsFile) {
    throw new Error(`Expected JS and CSS in ${tmpDir}, found: ${tmpFiles.join(', ')}`);
  }

  const cssContent = fs
    .readFileSync(path.join(tmpDir, cssFile), 'utf8')
    .replace(/<\/style/gi, '<\\/style');

  let jsContent = fs.readFileSync(path.join(tmpDir, jsFile), 'utf8');

  const imageRegex = /\/src\/assets\/images\/([a-zA-Z0-9_.-]+\.jpg)/g;
  const uniqueImages = new Set();
  for (const match of jsContent.matchAll(imageRegex)) {
    uniqueImages.add(match[1]);
  }

  const dataUriMap = new Map();
  for (const fileName of uniqueImages) {
    const absImagePath = path.join(rootDir, 'src', 'assets', 'images', fileName);
    if (!fs.existsSync(absImagePath)) {
      throw new Error(`Referenced image not found: ${absImagePath}`);
    }
    const isHero = fileName.startsWith('hero_');
    dataUriMap.set(fileName, optimizeImageToDataUri(absImagePath, isHero));
  }

  jsContent = jsContent.replace(imageRegex, (_full, fileName) => {
    return dataUriMap.get(fileName) ?? _full;
  });

  // Ensure inline script never terminates prematurely inside HTML
  jsContent = jsContent.replace(/<\/script/gi, '<\\/script');

  const sourceHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const headInnerMatch = sourceHtml.match(/<head>([\s\S]*?)<\/head>/i);
  const headInner = headInnerMatch
    ? headInnerMatch[1].trim()
    : `
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Bila² Bakehouse — Breads, Whole Cakes, Strudels &amp; Tarts</title>
  `.trim();

  const standaloneHtml = `<!doctype html>
<html lang="en">
  <head>
    ${headInner}
    <style>
${cssContent}
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script>
${jsContent}
    </script>
  </body>
</html>
`;

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outFile, standaloneHtml, 'utf8');
  fs.rmSync(tmpDir, { recursive: true, force: true });

  const sizeKb = (Buffer.byteLength(standaloneHtml, 'utf8') / 1024).toFixed(1);
  console.log(
    `Generated standalone/index.html (${sizeKb} KB, ${dataUriMap.size} embedded bakery photos)`,
  );
}

run().catch((err) => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.error(err);
  process.exit(1);
});
