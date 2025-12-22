#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const nunjucks = require('nunjucks');

const templatesDir = path.resolve(process.cwd(), 'src', 'templates');
const outDir = path.resolve(process.cwd(), 'dist-rendered');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function emptyDir(dir) {
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) {
      emptyDir(p);
      fs.rmdirSync(p);
    } else {
      fs.unlinkSync(p);
    }
  }
}

function renderTemplates() {
  if (!fs.existsSync(templatesDir)) {
    console.error('Templates directory not found:', templatesDir);
    process.exit(1);
  }

  ensureDir(outDir);
  emptyDir(outDir);

  const loader = new nunjucks.FileSystemLoader(templatesDir);
  const env = new nunjucks.Environment(loader, { autoescape: true });

  const files = fs.readdirSync(templatesDir).filter(f => f.endsWith('.njk'));
  if (files.length === 0) {
    console.warn('No .njk templates found in', templatesDir);
  }

  for (const file of files) {
    try {
      const name = file; // e.g. index.njk
      const outputName = file.replace(/\.njk$/i, '.html');
      const rendered = env.render(name);
      const outPath = path.join(outDir, outputName);
      fs.writeFileSync(outPath, rendered, 'utf8');
      console.log('Rendered', name, '->', outPath);
    } catch (err) {
      console.error('Failed to render', file, err && err.stack ? err.stack : err);
    }
  }

  console.log('\nAll done. Generated HTML files are in:', outDir);
}

renderTemplates();
