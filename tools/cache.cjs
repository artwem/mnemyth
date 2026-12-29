const fs = require('node:fs');
const {createHash} = require('node:crypto');

function assetPaths(source) {
  return JSON.parse(source.match(/const paths = (\[[^;]+\]);/)[1]);
}

// Normalize Git line endings only for text. Images must retain their original bytes.
function assetContent(path, bytes) {
  const text = /\.(js|html|css|webmanifest|svg)$/.test(path);
  return text ? bytes.toString().replaceAll('\r\n', '\n') : bytes;
}

function buildWorker(read = fs.readFileSync) {
  const source = read('sw.js').toString();
  const header = /^const CACHE = '[^']*';/;
  if (!header.test(source)) throw Error('Missing CACHE declaration in sw.js');
  const template = source.replace(header, "const CACHE = '';");
  const paths = assetPaths(template);
  const hash = createHash('sha256');
  for (const path of ['sw.js', ...paths]) {
    const bytes = path === 'sw.js' ? template : read(path);
    const content = assetContent(path, bytes);
    hash.update(JSON.stringify([path, Buffer.byteLength(content)]));
    hash.update(content);
  }
  const cache = 'mnem-' + hash.digest('hex');
  return {paths, cache, source: template.replace(header, "const CACHE = '" + cache + "';")};
}

module.exports = buildWorker;
module.exports.assetPaths = assetPaths;
module.exports.assetContent = assetContent;
if (require.main === module) {
  require('./reference.cjs')();
  const {source, cache} = buildWorker();
  if (source !== fs.readFileSync('sw.js', 'utf8')) {
    if (process.argv.includes('--check')) throw Error('Run node tools/cache.cjs to update sw.js');
    fs.writeFileSync('sw.js', source);
  }
  console.log(cache);
}
