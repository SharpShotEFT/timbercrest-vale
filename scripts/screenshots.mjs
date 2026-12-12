#!/usr/bin/env node
/**
 * Captures the five required views of the built game in headless Chromium.
 *
 * For each scene it opens `?shot=<scene>` on a local `vite preview` server,
 * waits for `window.__tv.ready`, checks the scene's subject really is on
 * screen, takes a 1280x720 PNG and refuses a near-uniform (blank) image by
 * decoding the PNG and measuring pixel variance. Any console error or page
 * error fails the run.
 */

import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'screenshots');
const PORT = Number(process.env.SHOT_PORT ?? 4179);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const VIEWPORT = { width: 1280, height: 720 };

/** A rendered scene always has a wide spread of colours; a blank canvas does not. */
const MIN_VARIANCE = 40;
const MIN_UNIQUE_COLOURS = 24;

const SHOTS = [
  {
    file: '01-homestead.png',
    scene: 'homestead',
    subject: 'opening homestead sightline',
    assert: () => {
      const zone = document.querySelector('.tv-zone');
      if (!zone || !/Homestead/i.test(zone.textContent ?? '')) throw new Error('zone pill does not read Homestead');
    },
  },
  {
    file: '02-farm-build.png',
    scene: 'farm',
    subject: 'farming and built structures',
    assert: () => {
      const state = window.__tv.state;
      const planted = state.farmTiles.filter((tile) => tile.state === 'planted');
      const stages = new Set(planted.map((tile) => (tile.crop && tile.growth >= 0 ? tile.growth : 0)));
      if (planted.length < 12) throw new Error(`only ${planted.length} planted tiles`);
      if (stages.size < 2) throw new Error('crops are not at multiple growth stages');
      if (state.buildings.length < 4) throw new Error('no placed buildings');
      if (state.cottageTier < 2) throw new Error('cottage is not upgraded');
    },
  },
  {
    file: '03-gathering.png',
    scene: 'gather',
    subject: 'gathering with the equipped tool',
    // Stand at the crystal and keep swinging so the capture lands mid-swing
    // with chips and sparks instead of an idle pose.
    prepare: async (page) => {
      await page.evaluate(() => window.__tv.teleport(28, -37.9, -Math.PI / 2));
      await page.waitForTimeout(150);
      await page.evaluate(() => {
        const press = () => {
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));
        };
        press();
        window.__shotSwing = window.setInterval(press, 250);
      });
      await page.waitForTimeout(180);
    },
    cleanup: async (page) => page.evaluate(() => window.clearInterval(window.__shotSwing)),
    assert: () => {
      const tv = window.__tv;
      if (tv.zone !== 'quarry') throw new Error(`player is in ${String(tv.zone)}, not the quarry`);
      if (tv.state.tools.pickaxe !== 'iron') throw new Error('pickaxe is not iron');
      // The staged stamina is 72; each mining hit spends some, so a lower value
      // proves the swings connected with a boulder.
      if (tv.state.stamina >= 72) throw new Error('the pickaxe never hit a boulder');
    },
  },
  {
    file: '04-bram-shop.png',
    scene: 'bram',
    subject: "Bram's equipment shop",
    assert: () => {
      const modal = document.querySelector('.tv-modal[aria-label="Bram\'s Toolsmith & Outfitter"]');
      if (!modal) throw new Error('Bram shop modal is not open');
      const bars = document.querySelectorAll('.tv-stats .tv-bar');
      if (bars.length < 3) throw new Error(`only ${bars.length} stat comparison bars`);
    },
  },
  {
    file: '05-lina-boutique.png',
    scene: 'lina',
    subject: "Lina's boutique with the live avatar preview",
    assert: () => {
      const modal = document.querySelector('.tv-modal[aria-label="Lina\'s Tailor & Cosmetic Boutique"]');
      if (!modal) throw new Error('Lina shop modal is not open');
      const canvas = document.querySelector('canvas.tv-preview-canvas');
      if (!canvas) throw new Error('live avatar preview canvas is missing');
      const tiles = document.querySelectorAll('.tv-shop-main .tv-card, .tv-shop-main .tv-tile');
      if (tiles.length < 2) throw new Error('no cosmetic tiles rendered');
    },
  },
];

// ------------------------------------------------------------------ browser

function findChromium() {
  if (process.env.PLAYWRIGHT_CHROMIUM_PATH) return process.env.PLAYWRIGHT_CHROMIUM_PATH;
  const cache = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (existsSync(cache)) {
    const builds = readdirSync(cache)
      .filter((entry) => /^chromium-\d+$/.test(entry))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const build of builds) {
      const binary = path.join(cache, build, 'chrome-linux', 'chrome');
      if (existsSync(binary)) return binary;
    }
  }
  for (const fallback of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    if (existsSync(fallback)) return fallback;
  }
  throw new Error('no Chromium found: install playwright browsers or set PLAYWRIGHT_CHROMIUM_PATH');
}

// ------------------------------------------------------------------- server

async function waitForServer(timeoutMs = 30_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(`${BASE_URL}/`);
      if (response.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`vite preview did not answer on ${BASE_URL}`);
}

function startServer() {
  const vite = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(process.execPath, [vite, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => {
    output += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    output += String(chunk);
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) output += `\nvite preview exited with ${code}`;
  });
  return { child, output: () => output };
}

// --------------------------------------------------------------------- PNG

/** Minimal decoder for the 8-bit, non-interlaced PNGs Chromium screenshots produce. */
function decodePng(buffer) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < signature.length; i += 1) {
    if (buffer[i] !== signature[i]) throw new Error('not a PNG');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data[8];
      const colourType = data[9];
      const interlace = data[12];
      if (bitDepth !== 8 || interlace !== 0) throw new Error(`unsupported PNG (depth ${bitDepth}, interlace ${interlace})`);
      channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colourType];
      if (!channels) throw new Error(`unsupported PNG colour type ${colourType}`);
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(height * stride);
  let source = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[source];
    source += 1;
    const row = y * stride;
    const prev = row - stride;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[source + x];
      const left = x >= channels ? pixels[row + x - channels] : 0;
      const up = y > 0 ? pixels[prev + x] : 0;
      const upLeft = y > 0 && x >= channels ? pixels[prev + x - channels] : 0;
      let result;
      switch (filter) {
        case 0:
          result = value;
          break;
        case 1:
          result = value + left;
          break;
        case 2:
          result = value + up;
          break;
        case 3:
          result = value + Math.floor((left + up) / 2);
          break;
        case 4: {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          const predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
          result = value + predictor;
          break;
        }
        default:
          throw new Error(`unknown PNG filter ${filter}`);
      }
      pixels[row + x] = result & 0xff;
    }
    source += stride;
  }
  return { width, height, channels, pixels };
}

function imageStats(png) {
  const { width, height, channels, pixels } = png;
  let sum = 0;
  let sumSquares = 0;
  const colours = new Set();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * channels;
      const r = pixels[index];
      const g = channels >= 3 ? pixels[index + 1] : r;
      const b = channels >= 3 ? pixels[index + 2] : r;
      const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sum += luminance;
      sumSquares += luminance * luminance;
      colours.add(((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3));
    }
  }
  const count = width * height;
  const mean = sum / count;
  const variance = sumSquares / count - mean * mean;
  return { mean, variance, uniqueColours: colours.size };
}

// --------------------------------------------------------------------- main

async function main() {
  if (!existsSync(path.join(ROOT, 'dist', 'index.html'))) {
    throw new Error('dist/ is missing: run `npm run build` before `npm run screenshots`');
  }
  await mkdir(OUT_DIR, { recursive: true });

  const server = startServer();
  const failures = [];
  let browser;
  try {
    try {
      await waitForServer();
    } catch (error) {
      throw new Error(`${error instanceof Error ? error.message : String(error)}\n${server.output().trim()}`);
    }
    browser = await chromium.launch({
      headless: true,
      executablePath: findChromium(),
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--hide-scrollbars',
        '--disable-dev-shm-usage',
      ],
    });
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    for (const shot of SHOTS) {
      const page = await context.newPage();
      const errors = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`console: ${message.text()}`);
      });
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
      try {
        await page.goto(`${BASE_URL}/?shot=${shot.scene}`, { waitUntil: 'load' });
        await page.waitForFunction(() => window.__tv?.ready === true, undefined, { timeout: 90_000 });
        await page.waitForTimeout(900);
        await shot.prepare?.(page);
        await page.evaluate(shot.assert);
        const pngBuffer = await page.screenshot({ type: 'png' });
        const stats = imageStats(decodePng(pngBuffer));
        if (stats.variance < MIN_VARIANCE || stats.uniqueColours < MIN_UNIQUE_COLOURS) {
          throw new Error(
            `image looks blank (variance ${stats.variance.toFixed(1)}, ${stats.uniqueColours} colours)`,
          );
        }
        if (errors.length > 0) throw new Error(errors.join('\n  '));
        await writeFile(path.join(OUT_DIR, shot.file), pngBuffer);
        console.log(
          `ok ${shot.file} - ${shot.subject} (variance ${stats.variance.toFixed(0)}, ${stats.uniqueColours} colours)`,
        );
      } catch (error) {
        failures.push(`${shot.file}: ${error instanceof Error ? error.message : String(error)}`);
        console.error(`fail ${shot.file}: ${error instanceof Error ? error.message : String(error)}`);
        if (errors.length > 0 && !(error instanceof Error && error.message.includes('console'))) {
          for (const line of errors) console.error(`  ${line}`);
        }
      } finally {
        try {
          await shot.cleanup?.(page);
        } catch {
          // The page may already be unusable after a failure.
        }
        await page.close();
      }
    }
  } finally {
    await browser?.close();
    server.child.kill('SIGTERM');
    if (failures.length > 0) console.error(server.output().trim());
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} of ${SHOTS.length} screenshots failed`);
    process.exitCode = 1;
    return;
  }
  console.log(`\ncaptured ${SHOTS.length} screenshots in screenshots/`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
