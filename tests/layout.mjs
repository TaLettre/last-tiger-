import { openGame } from './browser.js'
import assert from 'node:assert/strict'
const { browser, page, errors, shot } = await openGame()
try {
  await page.waitForTimeout(750)
  for (const [width, height] of [
    [1920, 1080],
    [1024, 768],
    [820, 1180],
    [768, 1024],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(190)
    const inside = await page.evaluate(() =>
      [...document.querySelectorAll('#title h1,#title button,#utility button,#footer')].every((el) => {
        const r = el.getBoundingClientRect()
        return r.x >= 0 && r.y >= 0 && r.bottom <= innerHeight && r.right <= innerWidth
      }),
    )
    console.log(width, height, inside)
    assert.ok(inside)
    await shot('layout' + width)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
