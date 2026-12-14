import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'

// Start the campaign through the player-facing skip path.
export async function enterBattle(page) {
  await page.click('#deploy')
  await page.waitForSelector('body[data-state="cinematic"] #film')
  await page.keyboard.press('Space')
  await page.waitForSelector('body[data-state="play"] #hud')
}

export async function openGame(width = 1440, height = 900) {
  const executablePath =
    process.env.BROWSER_PATH ||
    [
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      '/usr/bin/chromium',
      '/usr/bin/google-chrome',
    ].find(existsSync)
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling',
    ],
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = [],
    requests = []
  page.on('request', (r) => requests.push(r.url()))
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    console.log(m.type(), m.text().slice(0, 2000))
  })
  page.on('requestfailed', (r) => errors.push(r.failure()?.errorText + ' ' + r.url().slice(0, 160)))
  mkdirSync('.playtest', { recursive: true })
  const shot = async (name) =>
    page.screenshot({ path: '.playtest/' + name + '.jpg', quality: 93, timeout: 25000 })
  if (process.env.GAME_URL?.startsWith('file:')) await page.context().setOffline(true)
  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('body.loaded', { timeout: 30000, state: 'attached' }).catch(async (e) => {
    await shot('error')
    await browser.close()
    throw e
  })
  return { browser, page, errors, shot, requests }
}
