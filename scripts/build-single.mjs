#!/usr/bin/env node
// Run from any directory: node scripts/build-single.mjs
// Only dist/solo-exchange.html is written in the repository. esbuild stays in npx's cache.
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const outputPath = path.join(root, 'dist', 'solo-exchange.html');
const temporaryRoot = path.resolve(tmpdir());
const temporaryDir = await mkdtemp(path.join(temporaryRoot, 'solo-single-'));
const ESBUILD = 'esbuild@0.25.12';
const FONT_ROOT = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/';

// Lexical bindings also work when a sandbox forbids replacing window.localStorage.
// Each operation can fall back, including a later QuotaExceededError on setItem.
const storageShim = String.raw`
function createArtifactStorage(name) {
  const memory = new Map();
  let native = null;
  try {
    native = window[name];
    const probe = '__solo_storage_probe__' + Date.now();
    native.setItem(probe, probe);
    native.removeItem(probe);
    for (let i = 0; i < native.length; i++) {
      const key = native.key(i);
      if (key !== null) memory.set(key, native.getItem(key));
    }
  } catch { native = null; }
  return {
    get mode() { return native ? 'persistent' : 'memory'; },
    get length() {
      try { if (native) return native.length; } catch { native = null; }
      return memory.size;
    },
    key(index) {
      try { if (native) return native.key(index); } catch { native = null; }
      return [...memory.keys()][Number(index)] ?? null;
    },
    getItem(key) {
      key = String(key);
      try {
        if (native) {
          const value = native.getItem(key);
          if (value === null) memory.delete(key); else memory.set(key, value);
          return value;
        }
      } catch { native = null; }
      return memory.get(key) ?? null;
    },
    setItem(key, value) {
      key = String(key); value = String(value);
      memory.set(key, value);
      try { if (native) native.setItem(key, value); } catch { native = null; }
    },
    removeItem(key) {
      key = String(key); memory.delete(key);
      try { if (native) native.removeItem(key); } catch { native = null; }
    },
    clear() {
      memory.clear();
      try { if (native) native.clear(); } catch { native = null; }
    }
  };
}
const localStorage = createArtifactStorage('localStorage');
const sessionStorage = createArtifactStorage('sessionStorage');
// about:srcdoc with an opaque origin may reject the shell's default-route
// replaceState. Its router already handles an empty hash, so skip only
// that rejected history rewrite and let rendering continue normally.
const history = new Proxy(window.history, {
  get(target, key) {
    const value = Reflect.get(target, key, target);
    if (key === 'replaceState') return function (...args) {
      try { return value.apply(target, args); }
      catch (error) { if (error.name !== 'SecurityError') throw error; }
    };
    return typeof value === 'function' ? value.bind(target) : value;
  }
});
window.__soloArtifact = {
  get storageMode() { return localStorage.mode; },
  get sessionStorageMode() { return sessionStorage.mode; }
};
`;

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map(([, name, doubleQuoted, singleQuoted]) => [name.toLowerCase(), doubleQuoted ?? singleQuoted]));
}

function inlineStyle(name, css) {
  // Markers satisfy the existing ensureCss/setup guards without issuing a request.
  // In particular: link[href*="antigravity.css"] and link[data-codex-screens].
  const encodedName = encodeURIComponent(name);
  const marker = `<link rel="alternate" href="data:text/css,/*${encodedName}*/" data-solo-inlined${name === 'codex.css' ? ' data-codex-screens="true"' : ''}${name === 'antigravity.css' ? ' data-ag-css="1"' : ''}>`;
  return `<style data-source="css/${encodedName}">\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>\n${marker}`;
}

try {
  const index = await readFile(path.join(publicDir, 'index.html'), 'utf8');
  const cssNames = (await readdir(path.join(publicDir, 'css'))).filter(name => name.endsWith('.css')).sort();
  const cssFiles = new Map(await Promise.all(cssNames.map(async name => [name, await readFile(path.join(publicDir, 'css', name), 'utf8')])));
  // Build against a fresh snapshot, leaving the other workers' source files untouched.
  await cp(path.join(publicDir, 'js'), path.join(temporaryDir, 'js'), { recursive: true });
  const jsFilesIn = async dir => (await readdir(dir, { withFileTypes: true }))
    .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
    .map(entry => entry.name).sort();
  // Read both folders so new files (start.js, ai.js, ...) are bundled and checked without editing this list.
  const coreFiles = await jsFilesIn(path.join(temporaryDir, 'js'));
  const screenFiles = await jsFilesIn(path.join(temporaryDir, 'js', 'screens'));
  if (!coreFiles.includes('app.js')) throw new Error('public/js/app.js is missing.');
  if (!screenFiles.length) throw new Error('No screen modules found in public/js/screens.');
  const args = ['--yes', ESBUILD, 'js/app.js', '--bundle', '--format=iife', '--platform=browser', '--target=es2020', '--charset=utf8', '--define:import.meta.url=location.href', '--metafile=meta.json', '--outfile=bundle.js', '--log-level=warning'];
  // Windows executes the fixed npx command through cmd; no project/user text is interpolated.
  const command = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : 'npx';
  const commandArgs = process.platform === 'win32' ? ['/d', '/s', '/c', `npx ${args.join(' ')}`] : args;
  const result = spawnSync(command, commandArgs, { cwd: temporaryDir, encoding: 'utf8', windowsHide: true, timeout: 120000, maxBuffer: 10 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`esbuild failed: ${result.error?.message || result.stderr || result.stdout}`);
  if (result.stderr.trim()) process.stderr.write(result.stderr);

  const bundled = await readFile(path.join(temporaryDir, 'bundle.js'), 'utf8');
  const meta = JSON.parse(await readFile(path.join(temporaryDir, 'meta.json'), 'utf8'));
  const inputs = Object.keys(meta.inputs).map(name => name.replaceAll('\\', '/'));
  // esbuild expands app.js's dynamic screen import to a bundled module map.
  // Validate every discovered module: js/*.js (app, store, ui, ai ...) and every screen, including start.js.
  const expected = [...coreFiles.map(name => `js/${name}`), ...screenFiles.map(name => `js/screens/${name}`)];
  const missing = expected.filter(name => !inputs.includes(name));
  if (missing.length) throw new Error(`Missing bundled modules (not imported from js/app.js?): ${missing.join(', ')}`);
  if (Object.values(meta.outputs).some(output => output.imports.length)) throw new Error('Bundle still has external imports.');
  new Script(bundled); // Reject a bundle that cannot run as a classic script.

  let fontLinks = 0;
  const consumedCss = new Set();
  let html = index.replace(/<link\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi, tag => {
    const { rel, href = '' } = attributes(tag);
    if (rel !== 'stylesheet') return href.startsWith('data:') ? tag : '';
    if (href.startsWith(FONT_ROOT) && href.endsWith('.css') && fontLinks++ === 0) return tag;
    if (/^(?:https?:)?\/\//i.test(href)) throw new Error(`Only the Pretendard CDN is allowed: ${href}`);
    const name = path.posix.basename(href.split(/[?#]/)[0]);
    if (!cssFiles.has(name)) throw new Error(`Stylesheet not found in public/css: ${href}`);
    if (consumedCss.has(name)) return '';
    consumedCss.add(name);
    return inlineStyle(name, cssFiles.get(name));
  });
  const extraCss = cssNames.filter(name => !consumedCss.has(name)).map(name => inlineStyle(name, cssFiles.get(name))).join('\n');
  html = html.replace(/<\/head>/i, `${extraCss}\n</head>`);
  // A source accidentally added later cannot start making additional network requests.
  const csp = `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' ${FONT_ROOT}; font-src ${FONT_ROOT}; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'`;
  html = html.replace(/<head>/i, `<head>\n  <meta http-equiv="Content-Security-Policy" content="${csp}">\n  <style>body{font-family:-apple-system,BlinkMacSystemFont,'Pretendard',system-ui,sans-serif}</style>`);

  let entryCount = 0;
  const script = `(function () {\n'use strict';\n${storageShim}\n${bundled}\n})();`;
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, tag => {
    const { src, type } = attributes(tag.slice(0, tag.indexOf('>') + 1));
    if (type !== 'module' || !/^(?:\.\/|\/)?js\/app\.js$/.test(src || '')) throw new Error('Unexpected script in public/index.html; update the single-file builder.');
    entryCount++;
    return `<script>\n${script.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  });
  if (entryCount !== 1) throw new Error(`Expected exactly one app entry, found ${entryCount}.`);
  if (/<script\b[^>]*\bsrc\s*=/i.test(html) || /<script\b[^>]*\btype\s*=\s*["']module/i.test(html)) throw new Error('External/module script remains in the HTML.');
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, html, 'utf8');
  console.log(`Built ${outputPath}`);
  console.log(`${expected.length} modules (${screenFiles.length} screens), ${cssNames.length} stylesheets, ${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB; one classic script; storage fallback enabled.`);
  console.log('Only Pretendard may use the network; its stylesheet already has system-font fallbacks.');
} finally {
  // Only delete the exact temporary child created above, never a project or computed parent.
  if (path.dirname(temporaryDir) === temporaryRoot && path.basename(temporaryDir).startsWith('solo-single-')) {
    await rm(temporaryDir, { recursive: true, force: true });
  }
}
