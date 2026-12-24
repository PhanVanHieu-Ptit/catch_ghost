import { expect } from '@playwright/test';

export async function readLite(page) {
  return page.evaluate(() => {
    const run = globalThis.document.querySelector('[data-testid="lite-run"]');
    const result = globalThis.document.querySelector('.lite-results');
    return {
      phase: run?.getAttribute('data-phase') ?? null,
      state: run?.getAttribute('data-session-state') ?? null,
      position: run?.getAttribute('data-position')?.split(',').map(Number) ?? null,
      yaw: Number(run?.getAttribute('data-yaw') ?? 0),
      pitch: Number(run?.getAttribute('data-pitch') ?? 0),
      threat: run?.getAttribute('data-threat') ?? null,
      remaining:
        globalThis.document.querySelector('[data-testid="lite-timer"]')?.textContent ?? null,
      value: globalThis.document.querySelector('[data-testid="lite-value"]')?.textContent ?? null,
      outcome: result?.getAttribute('data-outcome') ?? null,
      resultValue:
        globalThis.document.querySelector('[data-testid="lite-result-value"]')?.textContent ?? null,
      elapsed: result?.querySelector('dl > div:nth-child(2) dd')?.textContent ?? null,
    };
  });
}

export async function prepareLite(page, url, seed, kit) {
  const opened = performance.now();
  const destination = `${url}/?perf#lite`;
  if (page.url() === destination) await page.reload({ waitUntil: 'domcontentloaded' });
  else await page.goto(destination, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Chuẩn bị ca trực', exact: true }).waitFor();
  const preparationVisibleMs = performance.now() - opened;
  await page.getByRole('textbox', { name: 'Mã ca trực', exact: true }).fill(seed);
  await page.locator(`input[value="${kit}"]`).check();
  return { opened, preparationVisibleMs };
}

export async function startLite(page) {
  await page.evaluate(() => globalThis.__DA_HANH_PERF__?.reset());
  await page.getByRole('button', { name: 'Bắt đầu lượt', exact: true }).click();
  await expect(page.getByTestId('lite-run')).toHaveAttribute('data-session-state', 'PLAYING', {
    timeout: 60000,
  });
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForFunction(
    () => globalThis.__DA_HANH_PERF__?.snapshot().series.frameMs?.samples > 1,
  );
}

export async function faceLite(page, x, z, y) {
  const current = await readLite(page);
  if (!current.position) throw new Error('No live Lite pose');
  const [px, py, pz] = current.position;
  const yaw = Math.atan2(px - x, pz - z);
  const pitch = y === undefined ? 0 : Math.atan2(y - py - 0.6, Math.hypot(px - x, pz - z));
  const dx = -Math.atan2(Math.sin(yaw - current.yaw), Math.cos(yaw - current.yaw)) / 0.002;
  const dy = -(pitch - current.pitch) / 0.002;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 160));
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('No canvas bounds');
  for (let step = 0; step < steps; step++) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(
      box.x + box.width / 2 + dx / steps,
      box.y + box.height * 0.45 + dy / steps,
      { steps: 3 },
    );
    await page.mouse.up();
  }
  await expect
    .poll(async () => {
      const pose = await readLite(page);
      return (
        Math.abs(pose.pitch - pitch) +
        Math.abs(Math.atan2(Math.sin(pose.yaw - yaw), Math.cos(pose.yaw - yaw)))
      );
    })
    .toBeLessThan(0.04);
}

/** Uses released keyboard input and published poses, never teleports or edits the run. */
export async function goLite(page, x, z) {
  await faceLite(page, x, z);
  await page.locator('canvas').focus();
  const initial = (await readLite(page)).position;
  if (!initial) throw new Error('No live Lite pose');
  const distance = Math.hypot(x - initial[0], z - initial[2]);
  if (distance < 0.3) return;
  const dx = (x - initial[0]) / distance,
    dz = (z - initial[2]) / distance;
  if (distance > 1) {
    await page.keyboard.down('w');
    try {
      await expect
        .poll(
          async () => {
            const pose = (await readLite(page)).position;
            if (!pose) throw new Error('Run ended during movement');
            return (pose[0] - initial[0]) * dx + (pose[2] - initial[2]) * dz;
          },
          { timeout: 15000, intervals: [40] },
        )
        .toBeGreaterThanOrEqual(distance - 1);
    } finally {
      await page.keyboard.up('w');
    }
  }
  await page.keyboard.down('Control');
  try {
    for (let attempt = 0; attempt < 30; attempt++) {
      const pose = (await readLite(page)).position;
      if (!pose) throw new Error('Run ended during approach');
      const tx = x - pose[0],
        tz = z - pose[2];
      if (Math.hypot(tx, tz) < 0.3) return;
      const forward = tx * dx + tz * dz,
        right = -tx * dz + tz * dx;
      const key =
        Math.abs(forward) >= Math.abs(right) ? (forward > 0 ? 'w' : 's') : right > 0 ? 'd' : 'a';
      await page.keyboard.press(key, { delay: 80 });
      await page.waitForTimeout(120);
    }
  } finally {
    await page.keyboard.up('Control');
  }
  throw new Error(`Failed to reach ${x},${z}; last pose ${JSON.stringify(await readLite(page))}`);
}

export async function withdrawLite(page) {
  await goLite(page, -3, 4);
  await faceLite(page, -3, 3, 0.55);
  await expect(page.getByRole('button', { name: 'Thu thập', exact: true })).toBeEnabled();
  await page.keyboard.press('e');
  await expect(page.getByTestId('lite-value')).toHaveText('25 / 70');
  await goLite(page, 0, 5.2);
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Xác nhận rút sớm', exact: true }).click();
  await expect(page.locator('.lite-results')).toHaveAttribute('data-outcome', 'Withdrawn', {
    timeout: 15000,
  });
  await expect(page.getByTestId('lite-result-value')).toHaveText('25 / 70');
}

export async function quotaLite(page) {
  await goLite(page, 5, 3);
  await goLite(page, 5, -1.6);
  await goLite(page, 7, -1.6);
  await faceLite(page, 7, -3, 0.55);
  await expect(page.getByRole('button', { name: 'Thu thập', exact: true })).toBeEnabled();
  await page.keyboard.press('e');
  await expect(page.getByTestId('lite-value')).toHaveText('45 / 70');
  await goLite(page, -7, -1.6);
  await faceLite(page, -7, -3, 0.55);
  await expect(page.getByRole('button', { name: 'Thu thập', exact: true })).toBeEnabled();
  await page.keyboard.press('e');
  await expect(page.getByTestId('lite-value')).toHaveText('80 / 70');
  await goLite(page, 5, -1.6);
  await goLite(page, 5, 3);
  await goLite(page, 0, 5.2);
  await page.keyboard.press('e');
  await expect(page.locator('.lite-results')).toHaveAttribute('data-outcome', 'Success', {
    timeout: 15000,
  });
}

export async function abandonLite(page) {
  await page.getByRole('button', { name: 'Kết thúc lượt này', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ ca trực', exact: true }).click();
  await expect(page.locator('.lite-results')).toHaveAttribute('data-outcome', 'Abandoned');
}
