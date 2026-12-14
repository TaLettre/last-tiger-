import { enterBattle, openGame } from './browser.js'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

process.env.GAME_URL = pathToFileURL(process.argv[2] || 'dist/index.html').href
const { page, browser, shot, errors, requests } = await openGame(1536, 864)
try {
  await page.waitForTimeout(640)
  await shot('release')
  assert.equal(await page.evaluate(() => document.fonts.check('800 40px "Barlow Condensed"')), true)
  assert.equal(await page.evaluate(() => window.__game === undefined), true)
  await enterBattle(page)
  await page.waitForTimeout(440)
  await page.mouse.down()
  await page.mouse.up()
  await page.waitForFunction(() => document.getElementById('remaining').textContent.endsWith('01'), null, {
    timeout: 6000,
  })
  assert.equal(await page.textContent('#shell0 strong'), '33')
  assert.equal(await page.textContent('#remaining'), '敌军剩余  01')
  await shot('release-game')
  await page.keyboard.press('p')
  assert.ok(await page.isVisible('#summary'))
  const external = requests.filter((url) => /^https?:/.test(url))
  assert.deepEqual(external, [])
  const files = requests.filter((url) => url.startsWith('file:'))
  if (await page.locator('script[src]').count()) {
    assert.ok(files.some((url) => url.endsWith('.js')) && files.some((url) => url.endsWith('.woff2')))
  } else {
    assert.deepEqual(files, [process.env.GAME_URL])
    assert.ok(await page.locator('script[data-license]').count())
  }
  assert.deepEqual(errors, [])
  console.log('Offline test passed. Local files', files.length)
} finally {
  await browser.close()
}
