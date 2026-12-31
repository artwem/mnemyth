'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const {extname} = require('node:path');
const buildWorker = require('../tools/cache.cjs');

const types = {'.js':'text/javascript', '.html':'text/html', '.css':'text/css',
  '.webmanifest':'application/manifest+json', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml'};

function release(marker) {
  const files = new Map();
  const worker = buildWorker(path => {
    let data = fs.readFileSync(path);
    if (marker && path === 'mnem.css') data = data + '\n:root { --test-release: ' + marker + '; }';
    files.set(path, data);
    return data;
  });
  if (!marker) assert.equal(worker.source, files.get('sw.js').toString(), 'Run node tools/cache.cjs');
  files.set('sw.js', worker.source);
  return {...worker, files};
}

function serve(getRelease) {
  const server = http.createServer((req, res) => {
    const current = getRelease();
    const path = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
    if (!current.files.has(path)) return res.writeHead(404).end();
    if (current.broken === path) {
      current.failed = true;
      return res.writeHead(503).end();
    }
    res.writeHead(200, {'Content-Type': types[extname(path)], 'Cache-Control':'no-store'});
    res.end(current.files.get(path));
  });
  return server;
}

async function failUpdate(page, build) {
  build.broken = 'quiz.js';
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker.addEventListener('statechange', () => { window.updateState = worker.state; });
    }, {once:true});
    await registration.update();
  });
  await page.waitForFunction(() => window.updateState === 'redundant');
  assert(build.failed, 'Missing simulated HTTP 503');
}

module.exports = {release, serve, failUpdate};
