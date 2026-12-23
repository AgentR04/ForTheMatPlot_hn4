import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, test } from '@playwright/test'
import QRCode from 'qrcode'
import { signIn, watch } from './people'

/** A short raw video of a printed code, which Chromium plays as if a camera saw it. */
function film(text: string) {
  const { data, size } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules
  const [width, height, cell] = [640, 480, 8]
  const left = Math.floor((width - size * cell) / 2), top = Math.floor((height - size * cell) / 2)
  const light = Buffer.alloc(width * height, 225)
  for (let y = 0; y < size * cell; y++) for (let x = 0; x < size * cell; x++) if (data[Math.floor(y / cell) * size + Math.floor(x / cell)]) light[(top + y) * width + left + x] = 25
  const frame = Buffer.concat([Buffer.from('FRAME\n'), light, Buffer.alloc((width * height) / 2, 128)])
  const file = join(mkdtempSync(join(tmpdir(), 'circulens-camera-')), 'label.y4m')
  writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420jpeg\n`), ...Array<Buffer>(10).fill(frame)]))
  return file
}

test('pointing the camera at a printed label opens that bin', async ({ baseURL }) => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${film(`${baseURL}/scan?bin=BIN-023`)}`] })
  const context = await browser.newContext({ baseURL, permissions: ['camera'], viewport: { width: 390, height: 844 } })
  await signIn(context, 'worker')
  const page = await context.newPage()
  const problems = watch(page)
  await page.goto('/scan')
  await expect(page.getByRole('heading', { name: 'Kurla Terminus' })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'मराठी' }).click()
  await expect(page.getByText('सुमारे किती किलो?')).toBeVisible()
  expect(problems).toEqual([])
  await browser.close()
})
