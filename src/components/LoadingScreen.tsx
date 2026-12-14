import { AXIS_FILL, BASE_AXIS } from "../lib/dayLayout.ts";
import { SPECIES } from "../lib/drawDinos.ts";
import { CLASSES, type ClassId } from "../lib/snapshot.ts";
import { Dino } from "./Dinos.tsx";
import HourAxis from "./HourAxis.tsx";

/** Squelettes de cartes de chaque colonne, en px sur l'axe de la vue jour (design/html/Etats.html). */
const SKELETONS: Record<ClassId, readonly { top: number; height: number }[]> = {
  cyber: [
    { top: 20, height: 80 },
    { top: 130, height: 95 },
    { top: 300, height: 70 },
  ],
  dev: [
    { top: 52, height: 62 },
    { top: 142, height: 62 },
    { top: 284, height: 100 },
  ],
};

// Script classique, exécuté dès sa lecture: un seul des sept dinos se montre, tiré à chaque
// ouverture, à gauche ou à droite au hasard (D050, comme `isMirrored` pour ceux de l'application).
const PICK_DINO = `{const d=document.querySelectorAll("[data-loading-dino]");const e=d[Math.floor(Math.random()*d.length)];e.hidden=false;e.firstElementChild.classList.toggle("-scale-x-100",Math.random()<.5)}`;

/**
 * Attente entre le déchiffrement et le montage de React: rendu en HTML statique dans
 * #root au build (vite.config.ts), puis remplacé par la vue au premier rendu.
 * Sans styles ni JS de l'application, il ne s'appuie que sur le CSS de la page.
 */
export default function LoadingScreen() {
  return (
    <div className="flex min-h-dvh flex-col bg-fond bg-[radial-gradient(var(--color-fond-points)_1.5px,transparent_1.5px)] bg-size-[22px_22px] text-encre">
      <header className="border-b-2 border-encre bg-surface">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 pt-3 pb-2">
          <img src="./favicon.svg" alt="" width={26} height={26} />
          <span className="font-titre text-xl leading-none">Créneausaure</span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-3 pb-3" aria-busy="true">
        <div className="grid grid-cols-2 gap-2 pt-2 pb-1.5 pl-10">
          {CLASSES.map((c) => (
            <span key={c.id} className="text-sm font-bold">
              {c.label}
            </span>
          ))}
        </div>
        <div className={AXIS_FILL}>
          <HourAxis axis={BASE_AXIS} />
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 left-10 grid grid-cols-2 gap-2"
          >
            {CLASSES.map((c) => (
              <div key={c.id} className="relative">
                {SKELETONS[c.id].map(({ top, height }) => (
                  <div
                    key={top}
                    className="absolute inset-x-0 rounded-[6px] border-2 border-dashed border-encre-douce bg-surface motion-safe:animate-pulse"
                    style={{ top, height }}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="absolute top-[200px] left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5">
            <span aria-hidden="true" className="flex size-16">
              {SPECIES.map((species) => (
                <span key={species} data-loading-dino="" hidden className="size-full">
                  <Dino species={species} humeur="content" className="size-full" />
                </span>
              ))}
            </span>
            <script dangerouslySetInnerHTML={{ __html: PICK_DINO }} />
            <p
              role="status"
              className="rounded-full bg-surface px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap"
            >
              Ouverture de l'EDT...
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
