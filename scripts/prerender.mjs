// node scripts/prerender.mjs [client build] [server build]
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
const [dist = 'dist', ssr = '.ssr'] = process.argv.slice(2);
const { render } = await import(resolve(ssr, 'entry-server.js'));
const file = `${dist}/index.html`;
const html = readFileSync(file, 'utf8');
if (!html.includes('<!--app-->')) throw new Error('no <!--app--> marker');
// The SSR build resolves the base to "/": make asset URLs relative like the client's, and leave below-the-fold images to the browser.
const app = render().replace(/<link rel="preload" as="image"[^>]*>/g, '').replace(/\b(src|href|poster)="\/(?!\/)/g, '$1="./');
const out = html.replace('<!--app-->', () => app);
if (/<script(?![^>]*\bsrc=)/.test(out)) throw new Error('inline script would break the content security policy');
writeFileSync(file, out);
rmSync(ssr, { recursive: true });
