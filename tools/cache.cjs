const fs = require('node:fs');
const {createHash} = require('node:crypto');

function buildWorker(read = fs.readFileSync) {
  const source = read('sw.js').toString();
  const header = /^const CACHE = '[^']*';/;
  if (!header.test(source)) throw Error('Missing CACHE declaration in sw.js');
  const template = source.replace(header, "const CACHE = '';");
  const paths = JSON.parse(template.match(/const paths = (\[[^;]+\]);/)[1]);
  const hash = createHash('sha256');
  for (const path of ['sw.js', ...paths]) {
    const bytes = path === 'sw.js' ? template : read(path);
    // Git can check out text with CRLF on Windows and LF on the deployment host.
    const content = path.endsWith('.png') ? bytes : bytes.toString().replaceAll('\r\n', '\n');
    hash.update(JSON.stringify([path, Buffer.byteLength(content)]));
    hash.update(content);
  }
  const cache = 'mnem-' + hash.digest('hex');
  return {paths, cache, source: template.replace(header, "const CACHE = '" + cache + "';")};
}

module.exports = buildWorker;
if (require.main === module) {
  require('./reference.cjs')();
  const {source, cache} = buildWorker();
  if (source !== fs.readFileSync('sw.js', 'utf8')) {
    if (process.argv.includes('--check')) throw Error('Run node tools/cache.cjs to update sw.js');
    fs.writeFileSync('sw.js', source);
  }
  console.log(cache);
}
