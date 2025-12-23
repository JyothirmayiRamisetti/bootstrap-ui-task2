import { defineConfig } from "vite";
import nunjucks from "nunjucks";
import fs from "fs";
import path from "path";

const isGithubPages = process.env.GITHUB_PAGES === 'true';
const repoBase = '/bootstrap-ui-task2/';

export default defineConfig({
  root: "src",
  base: isGithubPages ? repoBase : "/",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: path.resolve(process.cwd(), "src/templates/index.njk"),
        about: path.resolve(process.cwd(), "src/templates/about.njk"),
        contact: path.resolve(process.cwd(), "src/templates/contact.njk")
      },
      output: {
        entryFileNames: "[name].html"
      }
    }
  },
  plugins: [
    {
      name: "nunjucks-render",
      // Build-time HTML transform: render templates using a Nunjucks
      // Environment so extends/includes resolve reliably.
      transformIndexHtml(html, ctx) {
        try {
          const templatesDir = path.resolve(process.cwd(), 'src', 'templates');
          const loader = new nunjucks.FileSystemLoader(templatesDir);
          const env = new nunjucks.Environment(loader, { autoescape: true });

          // Derive template name from ctx.filename or ctx.path
          let templateName = null;
          if (ctx && ctx.filename && ctx.filename.endsWith('.njk')) {
            templateName = path.basename(ctx.filename);
          } else if (ctx && ctx.path) {
            const p = ctx.path.split('?')[0];
            if (p === '/' || p === '/index.html') templateName = 'index.njk';
            else {
              const base = path.basename(p);
              templateName = base ? (base.endsWith('.njk') ? base : `${base.split('.')[0]}.njk`) : 'index.njk';
            }
          }

          if (!templateName) return html;

          const templatePath = path.resolve(templatesDir, templateName);
          if (!fs.existsSync(templatePath)) return html;

          return env.render(templateName);
        } catch (e) {
          console.error('[nunjucks-render] transform error:', e && e.stack ? e.stack : e);
          return html;
        }
      }
      ,
      // Dev server middleware: render Nunjucks templates for common routes
      // so visiting /, /about, /contact returns rendered HTML instead of raw source.
      configureServer(server) {
        const templatesDir = path.resolve(process.cwd(), 'src', 'templates');
        const loader = new nunjucks.FileSystemLoader(templatesDir);
        const env = new nunjucks.Environment(loader, { autoescape: true });

        server.middlewares.use(async (req, res, next) => {
          try {
            if (req.method !== 'GET') return next();

            const url = req.url || '';
            const pathname = url.split('?')[0];

            // Map common routes to templates
            let templateName = null;
            if (pathname === '/' || pathname === '/index.html') templateName = 'index.njk';
            else if (pathname === '/about' || pathname === '/about.html') templateName = 'about.njk';
            else if (pathname === '/contact' || pathname === '/contact.html') templateName = 'contact.njk';
            else if (pathname.startsWith('/templates/')) templateName = path.basename(pathname);
            else if (pathname.endsWith('.njk')) templateName = path.basename(pathname);

            if (!templateName) return next();

            const templatePath = path.resolve(templatesDir, templateName);
            if (!fs.existsSync(templatePath)) return next();

            const rendered = env.render(templateName);

            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(rendered);
            return;
          } catch (err) {
            console.error('[nunjucks-dev-middleware] error:', err && err.stack ? err.stack : err);
            return next();
          }
        });
      }
    }
    ,
    // Copy raw assets from src/assets -> dist/assets after the build finishes
    {
      name: 'copy-static-assets',
      closeBundle() {
        const srcDir = path.resolve(process.cwd(), 'src', 'assets');
        const outDir = path.resolve(process.cwd(), 'dist', 'assets');
        if (!fs.existsSync(srcDir)) return;

        const copyRecursive = (from, to) => {
          if (!fs.existsSync(to)) fs.mkdirSync(to, { recursive: true });
          for (const entry of fs.readdirSync(from)) {
            const s = path.join(from, entry);
            const d = path.join(to, entry);
            const stat = fs.statSync(s);
            if (stat.isDirectory()) copyRecursive(s, d);
            else fs.copyFileSync(s, d);
          }
        };

        copyRecursive(srcDir, outDir);
      }
    }
  ]
});

