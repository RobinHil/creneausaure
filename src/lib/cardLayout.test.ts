import { describe, expect, it } from "vitest";
import { type CardMetrics, cardLayout } from "./cardLayout.ts";
import { PX_PER_MINUTE, WEEK_PX_PER_MINUTE } from "./dayLayout.ts";

/** Hauteur d'une carte de `minutes` à cette échelle, comme `spanBox`. */
const height = (minutes: number, scale = PX_PER_MINUTE) => Math.round(minutes * scale - 3);

/** Largeurs mesurées dans Chromium: "10:30 - 12:00", "10:30 -" et "10:30" en 11 px. */
const card = (metrics: Partial<CardMetrics>): CardMetrics => ({
  height: height(90),
  border: 2,
  width: 200,
  narrow: false,
  week: false,
  exam: false,
  rangeWidth: 69,
  splitWidth: 37,
  startWidth: 29,
  titleWidth: 80,
  badgeWidth: 48,
  titleNeed: 1,
  ...metrics,
});

describe("cardLayout", () => {
  it("empile titre, plage horaire et salle quand tout tient", () => {
    expect(cardLayout(card({}))).toEqual({
      vertical: false,
      mode: "stack",
      titleLines: 1,
      time: "range",
      paddingY: 5,
      examBadge: "none",
    });
  });

  it("garde deux lignes au titre qui les demande, la plage restant entière", () => {
    expect(cardLayout(card({ titleNeed: 3 }))).toMatchObject({ titleLines: 2, time: "range" });
  });

  it("coupe la plage après le tiret dans une voie étroite, au besoin en réduisant le padding", () => {
    // Vue jour à 390 px: voie de 76 px, 62 px de contenu; cours d'1 h 30 en cours (contour 3 px).
    const lane = card({ width: 76, titleNeed: 2, border: 3 });
    expect(cardLayout(lane)).toMatchObject({ titleLines: 2, time: "split", paddingY: 2 });
  });

  it("préfère deux lignes de titre et l'heure de début à une ligne de titre et la plage coupée", () => {
    const lane = card({ width: 76, titleNeed: 2, height: height(75) });
    expect(cardLayout(lane)).toMatchObject({ titleLines: 2, time: "start" });
  });

  it("donne une ligne au titre plutôt que de perdre les horaires sur une carte d'une heure", () => {
    expect(cardLayout(card({ height: height(60), titleNeed: 2 }))).toMatchObject({
      mode: "stack",
      titleLines: 1,
      time: "range",
      paddingY: 5,
    });
  });

  it("réduit le padding avant de mettre titre et horaires sur la même ligne", () => {
    const week = card({ week: true, height: height(45, WEEK_PX_PER_MINUTE), width: 64 });
    expect(cardLayout(week)).toMatchObject({ mode: "stack", paddingY: 2, time: "start" });
  });

  it("met titre et horaires sur la même ligne sur une carte de 30 minutes", () => {
    const short = card({ height: height(30) });
    expect(cardLayout(short)).toMatchObject({ mode: "inline", paddingY: 0, time: "range" });
    // Le titre entier passe avant la fin du cours: le début seul quand les deux ne tiennent pas.
    expect(cardLayout({ ...short, width: 160 })).toMatchObject({ mode: "inline", time: "start" });
  });

  it("pose la pastille Examen sur sa ligne, en tête d'un titre sur deux lignes, sinon la retire", () => {
    expect(cardLayout(card({ exam: true, height: height(120) }))).toMatchObject({
      examBadge: "row",
    });
    expect(cardLayout(card({ exam: true, titleNeed: 2 }))).toMatchObject({
      titleLines: 2,
      examBadge: "title",
    });
    expect(cardLayout(card({ exam: true, height: height(60) }))).toMatchObject({
      titleLines: 1,
      examBadge: "none",
    });
    // Sur une ligne, la pastille seulement si le titre tient en entier à côté.
    const short = card({ exam: true, height: height(45) });
    expect(cardLayout(short)).toMatchObject({ mode: "inline", examBadge: "title" });
    expect(cardLayout({ ...short, width: 160 })).toMatchObject({ examBadge: "none" });
  });

  it("écrit à la verticale, en deux colonnes, la voie étroite de la vue semaine", () => {
    // 1024 px, six jours: voie de 32 px, contour de 3 px pour un cours en cours.
    const lane = { narrow: true, week: true, width: 26, height: height(90, WEEK_PX_PER_MINUTE) };
    expect(cardLayout(card({ ...lane, border: 3 }))).toEqual({
      vertical: true,
      mode: "stack",
      titleLines: 1,
      time: "range",
      paddingY: 5,
      examBadge: "none",
    });
    // Une heure: la plage ne tient pas dans la hauteur, le début si.
    expect(cardLayout(card({ ...lane, height: height(60, WEEK_PX_PER_MINUTE) }))).toMatchObject({
      mode: "stack",
      time: "start",
    });
    // Trop étroite pour deux colonnes: l'heure de début à la suite du titre.
    expect(cardLayout(card({ ...lane, width: 20 }))).toMatchObject({
      vertical: true,
      mode: "inline",
      time: "start",
    });
  });

  it("passe à la verticale une carte trop étroite pour l'heure de début, plutôt que de la trancher", () => {
    // 7 px de padding de chaque côté: 28 px pour les 29 px de "10:30".
    expect(cardLayout(card({ width: 42, week: true }))).toMatchObject({
      vertical: true,
      mode: "stack",
    });
    expect(cardLayout(card({ width: 43, week: true }))).toMatchObject({ vertical: false });
  });

  it("réduit le padding d'une voie étroite avant de perdre l'heure de début", () => {
    // 45 min en vue semaine: 41 px, 37 px intérieurs; 27 px avec 5 px de padding, 33 avec 2.
    const lane = card({
      narrow: true,
      week: true,
      width: 26,
      height: height(45, WEEK_PX_PER_MINUTE),
    });
    expect(cardLayout(lane)).toMatchObject({ vertical: true, time: "start", paddingY: 2 });
  });

  it("n'écrit pas d'horaires qui ne tiendraient pas, même à la verticale", () => {
    const tiny = card({ narrow: true, week: true, width: 26, height: height(30) });
    expect(cardLayout(tiny)).toMatchObject({ vertical: true, time: "none" });
  });
});
