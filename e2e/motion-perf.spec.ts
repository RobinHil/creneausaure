import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { unlock } from "./unlock.ts";

// Fluidité des animations (#77, D040): processeur ralenti 4x, trace Chromium. Pour chaque
// action enchaînée, l'animation va de la deuxième image qui la montre (la première porte le
// rendu de React et sa mise en page) à la dernière; pendant ce temps, aucune image ne dépasse
// 20 ms et aucune mise en page n'a lieu. Lancé par just perf, hors de just check (D018).

const CPU_SLOWDOWN = 4;
/** Image la plus longue admise pendant une animation, en ms. */
const FRAME_BUDGET_MS = 20;

/** Ce que la mesure touche dans la page, sans types DOM côté e2e. */
interface Probe {
  requestAnimationFrame(callback: (now: number) => void): void;
  document: { getAnimations(): { playState: string }[] };
  console: { timeStamp(label: string): void };
  __motion?: { frames: number[]; start?: number; end?: number; active: boolean };
}

interface Measure {
  action: string;
  /** Durée de l'animation mesurée, en ms */
  animated: number;
  /** Image la plus longue pendant l'animation, en ms */
  worstFrame: number;
  /** Images de plus de 20 ms pendant l'animation */
  slowFrames: number;
  /** Mises en page pendant l'animation */
  layouts: number;
  /** Tâches de plus de 50 ms pendant l'animation */
  longTasks: number;
}

interface TraceEvent {
  name: string;
  cat: string;
  ph: string;
  ts: number;
  dur?: number;
  args?: { data?: { message?: string } };
}

async function startTrace(cdp: CDPSession) {
  await cdp.send("Tracing.start", {
    traceConfig: {
      includedCategories: ["devtools.timeline", "toplevel"],
    },
    transferMode: "ReturnAsStream",
  });
}

async function stopTrace(cdp: CDPSession): Promise<TraceEvent[]> {
  const done = new Promise<string>((resolve) =>
    cdp.once("Tracing.tracingComplete", (event) => resolve(event.stream!)),
  );
  await cdp.send("Tracing.end");
  const stream = await done;
  let text = "";
  for (;;) {
    const chunk = await cdp.send("IO.read", { handle: stream });
    text += chunk.base64Encoded ? Buffer.from(chunk.data, "base64").toString() : chunk.data;
    if (chunk.eof) break;
  }
  await cdp.send("IO.close", { handle: stream });
  const parsed = JSON.parse(text) as TraceEvent[] | { traceEvents: TraceEvent[] };
  return Array.isArray(parsed) ? parsed : parsed.traceEvents;
}

/**
 * Lance `act`, puis suit chaque image jusqu'à la fin des animations: repères de trace
 * (console.timeStamp) `<id>:start` à la deuxième image animée et `<id>:end` à chacune des
 * suivantes. La fenêtre s'arrête à la dernière image animée: ce qui suit la fin (le panneau
 * qui se ferme et rend le focus) n'est plus pendant l'animation.
 */
async function animate(page: Page, id: string, act: () => Promise<void>) {
  await page.evaluate((id) => {
    const win = globalThis as unknown as Probe;
    const state: NonNullable<Probe["__motion"]> = { frames: [], active: true };
    win.__motion = state;
    let seen = 0;
    let first: number | undefined;
    const tick = (now: number) => {
      if (!state.active) return;
      first ??= now;
      // Une animation finie qui garde sa dernière image (fill: forwards) ne bouge plus.
      const running = win.document.getAnimations().some((a) => a.playState === "running");
      // Action sans animation: rien à mesurer.
      if (!running && seen === 0 && now - first > 600) {
        state.start = state.end = now;
        state.active = false;
        return;
      }
      if (running) {
        seen += 1;
        if (seen === 2) {
          state.start = now;
          win.console.timeStamp(`${id}:start`);
        }
        if (seen >= 2) {
          state.frames.push(now);
          state.end = now;
          win.console.timeStamp(`${id}:end`);
        }
      } else if (seen > 0) {
        state.end ??= now;
        state.start ??= now;
        state.active = false;
        return;
      }
      win.requestAnimationFrame(tick);
    };
    win.requestAnimationFrame(tick);
  }, id);
  await act();
  // Attente dans la page, en un seul message: le sondage de waitForFunction envoyait une
  // évaluation à chaque image, dont la première, compilée sous le ralentissement, coûtait
  // une image de 30 à 50 ms à la première action de chaque séquence.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const win = globalThis as unknown as Probe;
        const wait = () => (win.__motion!.active ? win.requestAnimationFrame(wait) : resolve());
        wait();
      }),
  );
  return page.evaluate(() => {
    const motion = (globalThis as unknown as Probe).__motion!;
    const deltas = motion.frames.slice(1).map((t, i) => t - motion.frames[i]!);
    return { animated: motion.end! - motion.start!, deltas };
  });
}

/** Mises en page et longues tâches entre les repères de chaque action. */
function inWindows(events: TraceEvent[], id: string) {
  const mark = (suffix: string) =>
    events.findLast((e) => e.name === "TimeStamp" && e.args?.data?.message === `${id}:${suffix}`)
      ?.ts;
  const from = mark("start");
  const to = mark("end");
  if (from === undefined || to === undefined) return { layouts: -1, longTasks: -1 };
  const within = (e: TraceEvent) => e.ts >= from && e.ts <= to;
  return {
    layouts: events.filter((e) => e.name === "Layout" && within(e)).length,
    longTasks: events.filter((e) => e.name === "RunTask" && (e.dur ?? 0) > 50_000 && within(e))
      .length,
  };
}

async function run(page: Page, steps: [string, () => Promise<void>][]): Promise<Measure[]> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  await startTrace(cdp);
  const timings: { action: string; animated: number; deltas: number[] }[] = [];
  for (const [i, [action, act]] of steps.entries()) {
    timings.push({ action, ...(await animate(page, `a${i}`, act)) });
    // Pause entre deux actions, comme un vrai lecteur.
    await page.waitForTimeout(150);
  }
  const events = await stopTrace(cdp);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await cdp.detach();
  return timings.map(({ action, animated, deltas }, i) => ({
    action,
    animated: Math.round(animated),
    worstFrame: Math.round(Math.max(0, ...deltas) * 10) / 10,
    slowFrames: deltas.filter((d) => d > FRAME_BUDGET_MS).length,
    ...inWindows(events, `a${i}`),
  }));
}

function report(measures: Measure[]) {
  const lines = measures.map(
    (m) =>
      `${m.action}: ${m.animated} ms animés, image max ${m.worstFrame} ms, ${m.slowFrames} > ${FRAME_BUDGET_MS} ms, ${m.layouts} mises en page, ${m.longTasks} longues tâches`,
  );
  const text = lines.join("\n");
  console.log(text);
  test.info().annotations.push({ type: "motion", description: text });
  for (const m of measures) {
    expect.soft(m.layouts, `${m.action}: mises en page pendant l'animation`).toBe(0);
    expect.soft(m.slowFrames, `${m.action}: images de plus de ${FRAME_BUDGET_MS} ms`).toBe(0);
  }
}

const openAt = async (page: Page) => {
  await page.clock.setFixedTime(new Date("2026-12-09T09:00:00+01:00"));
  await unlock(page);
  await expect(
    page.getByRole("main").getByRole("listitem").getByRole("button").first(),
  ).toBeVisible();
  // Polices, dinos et première pose terminés avant la mesure.
  await page.waitForTimeout(500);
};

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** Tête de classe du filtre (D048): la première, celle du lundi en vue semaine. */
const toggle = (page: Page, label: string) =>
  page.getByRole("button", { name: `Afficher seulement ${label}`, exact: true }).first();
const card = (page: Page, n = 0) =>
  page.getByRole("main").getByRole("listitem").getByRole("button").nth(n);

test.describe("mobile 390x844", () => {
  test("jours, feuille de détail et vues s'enchaînent sans image perdue", async ({ page }) => {
    test.setTimeout(120_000);
    await openAt(page);
    report(
      await run(page, [
        ["jour suivant", () => button(page, "Jour suivant").click()],
        ["jour suivant", () => button(page, "Jour suivant").click()],
        ["jour précédent", () => button(page, "Jour précédent").click()],
        ["Cyber seul", () => toggle(page, "Cyber").click()],
        ["Dev seul", () => toggle(page, "Dev").click()],
        ["deux classes", () => toggle(page, "Dev").click()],
        ["ouverture de la feuille", () => card(page).click()],
        ["fermeture de la feuille", () => button(page, "Fermer").first().click()],
        ["vue semaine", () => page.getByRole("button", { name: "Semaine", exact: true }).click()],
        ["vue jour", () => page.getByRole("button", { name: "Jour", exact: true }).click()],
      ]),
    );
  });
});

test.describe("desktop 1440x900", () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false });

  test("semaines, panneau, vues et jours s'enchaînent sans image perdue", async ({ page }) => {
    test.setTimeout(120_000);
    await openAt(page);
    report(
      await run(page, [
        ["semaine suivante", () => button(page, "Semaine suivante").click()],
        ["semaine précédente", () => button(page, "Semaine précédente").click()],
        ["ouverture du panneau", () => card(page).click()],
        ["autre cours", () => card(page, 3).click()],
        ["fermeture du panneau", () => button(page, "Fermer").first().click()],
        ["Cyber seul, vue semaine", () => toggle(page, "Cyber").click()],
        ["Dev seul, vue semaine", () => toggle(page, "Dev").click()],
        ["deux classes, vue semaine", () => toggle(page, "Dev").click()],
        ["vue jour", () => page.getByRole("button", { name: "Jour", exact: true }).click()],
        ["jour suivant", () => button(page, "Jour suivant").click()],
        ["ouverture du panneau, vue jour", () => card(page).click()],
        ["fermeture du panneau, vue jour", () => button(page, "Fermer").first().click()],
      ]),
    );
  });
});
