const openMenu=require('./menu.cjs');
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
    const library = () => openMenu(page,'library');
    await page.goto(pathToFileURL('index.html').href);
    await library();
    await page.locator('#importEPUB').setInputFiles({
      name: 'test.epub', mimeType: 'application/epub+zip', buffer
    });
    await page.locator('#readerStatus').getByText(/Другое издание: точные переходы отключены/).waitFor();

    // Повторное открытие читает сохранённую книгу из IndexedDB.
    await page.reload();
    await page.fill('#homeSearch','зеленый фонарь');
    await page.selectOption('#resultKind','book');
    const hit=page.locator('#globalResults [data-type=book] .search-hit').first();
    await hit.waitFor();
    assert.match(await hit.innerText(),/зелёный фонарь/);
    await hit.click();
    await page.waitForSelector('#readerContent mark');
    await page.click('#backToSearch');
    await page.waitForFunction(()=>document.activeElement.matches('#globalResults .search-hit'));
    assert.equal(await page.inputValue('#homeSearch'),'зеленый фонарь');
    await page.selectOption('#visibility','read');
    assert.equal(await page.locator('#globalResults .search-hit').count(),0);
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
    await page.keyboard.press('Escape');
    await names.last().click();
    await page.waitForSelector('#sheetClose');
    await page.click('#fullCard');
    await page.click('#goBack');
    await names.last().waitFor();
    assert(await names.last().evaluate(e=>e===document.activeElement));
    console.log('Synthetic EPUB import, persistence and reading OK');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
