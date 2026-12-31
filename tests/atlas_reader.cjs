'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    // Expose the live reader only inside this disposable Chromium context.
    await page.route('**/mnem.js', route => {
      const source = fs.readFileSync(path.join(root, 'mnem.js'), 'utf8');
      const body = source.replace(/\}\)\(\);\s*$/, 'window.testReader={parseBook,searchBlocks,navigate,opened};})();');
      return route.fulfill({contentType:'text/javascript', body});
    });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
    await page.waitForFunction(() => window.testReader, null, {timeout:5000});
    await page.addScriptTag({path:path.join(root, 'src/atlas/reader.js')});
    const result = await page.evaluate(async () => {
      const file = 'ch1-10.xhtml', book = 'm';
      const zip = {
        entries:new Set(['OPS/' + file]),
        text:async () => '<html><body><p class="p1"/><div class="title"><p>T</p></div><p class="v">V</p><p class="p1">P</p></body></html>'
      };
      const edition = {key:book, exact:true, zip};
      const read = (p, b = edition) => AtlasReader.resolve({book,file,p}, b, testReader.searchBlocks);
      return Promise.all([read(1,null),read(1,{...edition,exact:false}),read(1,{...edition,key:'h'}),
        read(0),read(5),read(2),read(3),read(4)]);
    });
    const pos = {book:'m',file:'OPS/ch1-10.xhtml'};
    assert.deepEqual(result, [null,null,null,null,null,
      {...pos,p:null,hit:{index:1,terms:[]}}, {...pos,p:null,hit:{index:2,terms:[]}}, {...pos,p:2,hit:null}]);

    if (process.argv.includes('--books')) {
      const dir = path.join(root, 'books');
      const books = ['M','G','T','K'].map(prefix => path.join(dir,
        fs.readdirSync(dir).find(name => name.startsWith(prefix) && name.endsWith('.epub'))));
      await page.evaluate(() => {
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = true;
        input.id = 'atlasBooks';
        document.body.append(input);
      });
      await page.setInputFiles('#atlasBooks', books);
      const csv = fs.readFileSync(path.join(root, 'docs/atlas/hits.csv'), 'utf8');
      const rows = csv.trim().split(/\r?\n/).slice(1).map(row => row.split(',').slice(-4,-1).join('|'));
      const counts = await page.evaluate(async rows => {
        const {parseBook,searchBlocks,navigate,opened} = testReader;
        for (const file of document.querySelector('#atlasBooks').files) {
          const edition = await parseBook(file);
          if (!edition.exact) throw Error('Wrong edition');
          opened.set(edition.key, edition);
        }
        let paragraphs = 0, blocks = 0;
        const checked = new Set();
        for (const row of rows) {
          const [book,file,number] = row.split('|');
          const address = {book,file,p:Number(number)};
          const target = await AtlasReader.resolve(address,opened.get(book),searchBlocks);
          if (!target || target.book !== book || target.file !== 'OPS/' + file) throw Error(row);
          if (target.hit) blocks++;
          else paragraphs++;
          const heading = row === 'k|ch1-5.xhtml|27';
          if (heading || (!target.hit && !checked.has(book) && target.p !== address.p)) {
            const scroll = Element.prototype.scrollIntoView;
            let destination;
            if (heading) Element.prototype.scrollIntoView = function () { destination = this };
            const ok = await navigate(book,target.file,'',target.p,true,target.hit);
            if (!ok) throw Error('navigate ' + row);
            if (heading) {
              await new Promise(requestAnimationFrame);
              Element.prototype.scrollIntoView = scroll;
              if (!target.hit || !/^олимп$/i.test(destination?.textContent)) throw Error(row);
            } else {
              const active = document.querySelector('#readerContent .target');
              if (Number(active?.dataset.para) !== target.p) throw Error(row);
              checked.add(book);
            }
          }
        }
        return {paragraphs,blocks,editions:checked.size};
      }, [...new Set(rows)]);
      console.log(counts);
      assert.equal(counts.editions,4);
      assert.equal(counts.paragraphs,3221);
      assert.equal(counts.blocks,72);
    }
    console.log('Atlas reader OK');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1});
