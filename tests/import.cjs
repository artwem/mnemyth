const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function main() {
  const buffer = execFileSync('python', ['-X', 'utf8', 'tests/sample_epub.py']);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport: {width: 375, height: 810}});
    page.setDefaultTimeout(8000);
    const library = () => page.click('.primary-nav [data-tab=library]');
    await page.goto(pathToFileURL('index.html').href);
    await library();
    await page.locator('#importEPUB').setInputFiles({
      name: 'test.epub', mimeType: 'application/epub+zip', buffer
    });
    await page.locator('#readerStatus').getByText(/Другое издание: точные переходы отключены/).waitFor();

    // Повторное открытие читает сохранённую книгу из IndexedDB.
    await page.reload();
    await library();
    const row = page.locator('.mnem-book').filter({hasText: 'Импортировано · другое издание'});
    assert.match(await row.innerText(), /Мифы/);
    await row.getByText('Читать').click();
    await page.locator('#readerContent').getByText('На маяке зажгли зелёный фонарь.').waitFor();
    assert.match(await page.locator('#chapterSelect option:checked').innerText(), /Маяк/);
    const names = page.locator('#readerContent .name-link');
    assert.deepEqual(await names.allTextContents(), ['Полифем','Одиссей']);
    await names.first().click();
    assert.equal(await page.locator('dialog[open] .name-choice').count(),2);
    console.log('Synthetic EPUB import, persistence and reading OK');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
