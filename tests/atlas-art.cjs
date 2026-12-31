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
  assert.deepEqual(samples.map(s => s.id), ['map-earth','map-cosmos','local-delphi','p01','p03'])
  for (const {file, size} of samples) {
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
        (i.className === 'small' || i.alt && Math.abs(i.width/i.height - i.getAttribute('width')/i.getAttribute('height')) < .01))))
      for (const {id,spots} of samples.filter(s => s.spots)) {
        const section = page.locator('#' + id)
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
