// Place libre d'une carte de cours (D050): le plus grand carré que son texte laisse vide, où
// poser un dino sans toucher à ce que la carte écrit. Le texte garde la priorité (cardLayout).
import { type RefObject, useLayoutEffect, useState } from "react";
import type { Course } from "./snapshot.ts";

/** Clé d'une carte de cours, d'un jour affiché: son dino et sa place libre se retrouvent par elle. */
export function cardKey(date: string, course: Pick<Course, "classId" | "uid">): string {
  return `${date}/${course.classId}/${course.uid}`;
}

/** Boîte en px, repères de la carte. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Carré libre où poser le dino, en px depuis le coin haut gauche de la carte. */
export interface Room {
  left: number;
  top: number;
  size: number;
}

/** Plus petit côté d'un dino de carte, en px: dessous, il n'y en a pas. */
export const MIN_ROOM = 12;
/** Air gardé entre le dino et le texte, et entre le dino et le contour de la carte, en px. */
export const TEXT_CLEARANCE = 2;
export const BORDER_CLEARANCE = 3;
/** Plus grand côté d'un dino de carte, en px, par vue. */
export const MAX_ROOM = { day: 56, week: 44 } as const;

interface RoomParams {
  /** Taille de la carte, contour compris, et épaisseur de son contour, en px. */
  width: number;
  height: number;
  border: number;
  /** Estompage vers les bornes de l'axe, où rien ne se lit: la place le laisse de côté. */
  fadeTop?: number;
  fadeBottom?: number;
  /** Boîtes de ce que la carte écrit ou dessine (texte, étiquettes, icônes). */
  ink: readonly Box[];
  max: number;
}

/** Épaisseur de la ligne de l'heure, liseré compris, et part qui la précède, en px (NowMarker). */
const NOW_LINE = 4;
const NOW_ABOVE = 1;

/** Boîte de la ligne de l'heure qui traverse la carte, `nowTop` depuis le haut de la carte. */
export function nowLineBox(width: number, nowTop: number): Box {
  return { left: 0, right: width, top: nowTop - NOW_ABOVE, bottom: nowTop - NOW_ABOVE + NOW_LINE };
}

/**
 * Plus grand carré libre de la carte, au pixel entier: à 2 px au moins de chaque boîte de
 * texte et à 3 px du contour, plafonné à `max`. Ex aequo, le plus bas puis le plus à droite,
 * là où un mascotte se pose; un carré plus grand que `max` y garde son coin bas droit.
 * Nul sous `MIN_ROOM`.
 */
export function cardRoom({
  width,
  height,
  border,
  fadeTop = 0,
  fadeBottom = 0,
  ink,
  max,
}: RoomParams): Room | null {
  const inset = border + BORDER_CLEARANCE;
  const left = Math.ceil(inset);
  const top = Math.ceil(inset + fadeTop);
  const w = Math.floor(width - inset) - left;
  const h = Math.floor(height - inset - fadeBottom) - top;
  if (w < MIN_ROOM || h < MIN_ROOM) return null;
  // Cellules occupées: le texte élargi de son air, d'un pixel entier vers l'extérieur.
  const taken = new Uint8Array(w * h);
  for (const box of ink) {
    const x1 = Math.max(0, Math.floor(box.left - TEXT_CLEARANCE) - left);
    const x2 = Math.min(w, Math.ceil(box.right + TEXT_CLEARANCE) - left);
    const y1 = Math.max(0, Math.floor(box.top - TEXT_CLEARANCE) - top);
    const y2 = Math.min(h, Math.ceil(box.bottom + TEXT_CLEARANCE) - top);
    for (let y = y1; y < y2; y++) taken.fill(1, y * w + x1, y * w + Math.max(x1, x2));
  }
  // Plus grand carré vide de coin bas droit en (x, y), ligne après ligne.
  let above = new Int16Array(w + 1);
  let row = new Int16Array(w + 1);
  let best = 0;
  let found: { x: number; y: number } | null = null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const side = taken[y * w + x] ? 0 : Math.min(above[x]!, above[x + 1]!, row[x]!) + 1;
      row[x + 1] = side;
      if (side >= best && side >= MIN_ROOM) {
        best = Math.max(best, side);
        found = { x, y };
      }
    }
    [above, row] = [row, above];
  }
  if (!found) return null;
  // Plusieurs carrés atteignent `best`: le dernier trouvé est le plus bas, puis le plus à droite.
  const size = Math.min(best, Math.floor(max));
  return { left: left + found.x + 1 - size, top: top + found.y + 1 - size, size };
}

/** Fonds sans couleur, en rgba() ou en syntaxe moderne à alpha nul. */
const TRANSPARENT = /^(transparent|rgba\([^)]*, 0\)|[a-z-]+\([^)]*\/ 0(\.0+)?\))$/;

/**
 * Boîtes de ce que la carte montre, en px depuis son coin haut gauche: lignes de texte
 * (tronquées, comme on les voit), pastilles, icônes. Les éléments `data-text` (mesures
 * invisibles) et `data-dino` (le dino lui-même) n'en font pas partie. `width` est la largeur
 * calculée de la carte.
 */
export function measureInk(card: HTMLElement, width: number): Box[] {
  const origin = card.getBoundingClientRect();
  // Une carte déformée par une animation garde ses propres px.
  const scale = width > 0 ? origin.width / width : 1;
  const win = card.ownerDocument.defaultView!;
  const boxes: Box[] = [];
  /** Part d'une boîte que rognent les ancêtres de `from` jusqu'à la carte. */
  const clip = (rect: DOMRect, from: HTMLElement): Box | null => {
    const box = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    for (let el: HTMLElement | null = from; el && el !== card; el = el.parentElement) {
      const style = win.getComputedStyle(el);
      if (style.overflowX === "visible" && style.overflowY === "visible") continue;
      const edge = el.getBoundingClientRect();
      if (style.overflowX !== "visible") {
        box.left = Math.max(box.left, edge.left);
        box.right = Math.min(box.right, edge.right);
      }
      if (style.overflowY !== "visible") {
        box.top = Math.max(box.top, edge.top);
        box.bottom = Math.min(box.bottom, edge.bottom);
      }
    }
    return box.right > box.left && box.bottom > box.top ? box : null;
  };
  const push = (box: Box | null) => {
    if (!box) return;
    boxes.push({
      left: (box.left - origin.left) / scale,
      top: (box.top - origin.top) / scale,
      right: (box.right - origin.left) / scale,
      bottom: (box.bottom - origin.top) / scale,
    });
  };
  const range = card.ownerDocument.createRange();
  const visit = (el: HTMLElement) => {
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (!node.textContent?.trim()) continue;
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) push(clip(rect, el));
      } else if (node instanceof HTMLElement || node instanceof SVGElement) {
        if (node instanceof HTMLElement && ("text" in node.dataset || "dino" in node.dataset)) {
          continue;
        }
        const style = win.getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const painted =
          node instanceof SVGSVGElement ||
          parseFloat(style.borderTopWidth) > 0 ||
          !TRANSPARENT.test(style.backgroundColor);
        const host = node.parentElement!;
        if (painted) push(clip(node.getBoundingClientRect(), host));
        if (!(node instanceof SVGSVGElement) && node instanceof HTMLElement) visit(node);
      }
    }
  };
  visit(card);
  return boxes;
}

/**
 * Place libre de la carte, relue avant la peinture après chaque rendu (le texte a pu changer
 * de forme) et à chaque changement de taille de la carte; une place identique ne rend pas à
 * nouveau. Sans carte mesurable (tests unitaires sans mise en page), aucune place.
 */
export function useCardRoom(
  refs: { card: RefObject<HTMLElement | null> },
  params: Pick<RoomParams, "border" | "fadeTop" | "fadeBottom" | "max"> & {
    /** Ligne de l'heure qui traverse la carte, en px depuis son haut, ou null. */
    nowTop?: number | null;
  },
): Room | null {
  const [room, setRoom] = useState<Room | null>(null);
  const { border, fadeTop, fadeBottom, max, nowTop = null } = params;
  useLayoutEffect(() => {
    const box = refs.card.current;
    if (!box) return;
    const update = () => {
      // Dimensions calculées plutôt que boîte à l'écran: le glissement d'un jour la déformerait.
      const style = getComputedStyle(box);
      const width = parseFloat(style.width);
      const height = parseFloat(style.height);
      const next =
        width > 0 && height > 0
          ? cardRoom({
              width,
              height,
              border,
              fadeTop,
              fadeBottom,
              ink: [
                ...measureInk(box, width),
                ...(nowTop === null ? [] : [nowLineBox(width, nowTop)]),
              ],
              max,
            })
          : null;
      setRoom((previous) =>
        previous?.left === next?.left &&
        previous?.top === next?.top &&
        previous?.size === next?.size
          ? previous
          : next,
      );
    };
    update();
  });
  return room;
}
