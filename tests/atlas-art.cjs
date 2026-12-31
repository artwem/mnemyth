const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const fs = require('node:fs')

async function check(browser) {
  const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (!r.url().startsWith('file:')) errors.push(r.url()) })
  const dir = path.resolve(__dirname, '../assets/atlas')
  await page.goto(pathToFileURL(path.join(dir, 'preview.html')).href)
  const samples = await page.evaluate(() => atlasSamples)
  const ids = Array.from({length:19}, (_,i) => 'p' + String(i+1).padStart(2,'0'))
  assert.deepEqual(samples.map(s => s.id), ['map-earth','map-earth','map-cosmos','local-delphi','local-knossos','local-troy',...ids])
  const registry = fs.readFileSync(path.resolve(dir, '../../docs/atlas/art.md'), 'utf8')
  for (const {id,key,size} of samples.filter(s => ids.includes(s.id))) {
    assert.equal(size[0], size[1]*2)
    assert(registry.split('\n').find(row => row.startsWith('| ' + id + ' |')).includes('`' + key + '`'))
  }
  for (const {anchors,projection} of samples.filter(s => s.anchors)) {
    const {west,north,unitsPerDegree:[dx,dy]} = projection
    for (const {lat,lon,at:[x,y]} of anchors) {
      assert(Math.abs((lon-west)*dx-x)<.1 && Math.abs((north-lat)*dy-y)<.1)
    }
  }
  assert.equal(await page.locator('.small').count(), samples.length)
  for (const {file, size, bytes, thumb, thumbBytes} of samples) {
    assert.equal(fs.statSync(path.join(dir, thumb)).size, thumbBytes)
    const source = fs.readFileSync(path.join(dir, file))
    assert.equal(file.endsWith('.svg') ? Buffer.byteLength(source.toString().replaceAll('\r\n', '\n')) : source.length, bytes, file)
    if (!file.endsWith('.svg')) continue
    const svg = fs.readFileSync(path.join(dir, file), 'utf8')
    assert(svg.includes('viewBox="0 0 ' + size.join(' ') + '"'))
    assert.doesNotMatch(svg, /<(text|script|image|foreignObject)\b/i)
  }
  for (const width of [320,375,430]) {
    await page.setViewportSize({ width, height: 740 })
    for (const mode of ['light','dark']) {
      if (await page.evaluate(() => document.documentElement.classList.contains('dark')) !== (mode === 'dark'))
        await page.click('#theme')
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), '20px')
      assert(await page.evaluate(() => [...document.images].every(i => i.naturalWidth &&
        (i.className === 'small' ? i.naturalWidth === 192 : i.alt && Math.abs(i.width/i.height - i.getAttribute('width')/i.getAttribute('height')) < .01))))
      for (const {id,view,spots} of samples.filter(s => s.spots)) {
        const section = page.locator('#' + id + (view ? '-' + view : ''))
        const pins = section.locator('.pin')
        assert.equal(await pins.count(), spots.flatMap(s => s.at).length)
        assert(await pins.evaluateAll(nodes => {
          const boxes = nodes.map(n => n.getBoundingClientRect())
          const frame = nodes[0].parentElement.getBoundingClientRect()
          return boxes.every((b,i) => b.width >= 44 && b.height >= 44 &&
            b.left >= frame.left && b.right <= frame.right && b.top >= frame.top && b.bottom <= frame.bottom &&
            boxes.slice(i+1).every(c => c.left >= b.right || c.right <= b.left || c.top >= b.bottom || c.bottom <= b.top))
        }), id)
        for (const b of await section.locator('button').all()) {
          if (await b.getAttribute('class') === 'pin') await b.click()
          else await b.press('Enter')
          const i = Number(await b.getAttribute('data-index'))
          assert.equal(await section.locator('output').innerText(), (i+1) + ' · ' + spots[i].label)
          assert.equal(await section.locator('.pin[aria-pressed=true]').count(), spots[i].at.length)
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        }
      }
      await page.uncheck('input')
      assert.equal(await page.locator('.pin:visible, svg:visible').count(), 0)
      await page.check('input')
      console.log(width, mode, 'OK')
    }
  }
  assert.deepEqual(errors, [])
}
;(async () => {
  const browser = await chromium.launch()
  try { await check(browser) } finally { await browser.close() }
})()
