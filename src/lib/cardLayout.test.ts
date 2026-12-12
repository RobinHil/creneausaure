import { describe, expect, it } from "vitest";
import { type CardMetrics, cardLayout, shortestTitle } from "./cardLayout.ts";
import { CARD_GAP, MIN_CARD_HEIGHT, PX_PER_MINUTE } from "./dayLayout.ts";

/** Échelle d'une vue semaine haute, en px par minute. */
const WEEK_PX_PER_MINUTE = 0.98;

/** Hauteur d'une carte de `minutes` à cette échelle, comme `layoutColumn`. */
const height = (minutes: number, scale = PX_PER_MINUTE) =>
  Math.max(MIN_CARD_HEIGHT, Math.round(minutes * scale) - CARD_GAP);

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
  badgeShortWidth: 34,
  markerWidth: 0,
  startSmallWidth: 27,
  titleMinWidth: 32,
  titleMinSmallWidth: 25,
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
      titleSmall: false,
      timeSize: 11,
      paddingY: 5,
      paddingX: 7,
      examBadge: "none",
      badgeShort: false,
      markers: false,
    });
  });

  it("garde deux lignes au titre qui les demande, la plage restant entière", () => {
    expect(cardLayout(card({ titleNeed: 3 }))).toMatchObject({ titleLines: 2, time: "range" });
  });

  it("coupe la plage après le tiret dans une voie étroite, au besoin en réduisant le padding", () => {
    // Vue jour à 390 px: voie de 76 px, 62 px de contenu, 74 px de haut; cours en cours (contour 3 px).
    const lane = card({ width: 76, titleNeed: 2, border: 3, height: 74 });
    expect(cardLayout(lane)).toMatchObject({ titleLines: 2, time: "split", paddingY: 2 });
  });

  it("préfère deux lignes de titre et l'heure de début à une ligne de titre et la plage coupée", () => {
    const lane = card({ width: 76, titleNeed: 2, height: height(75) });
    expect(cardLayout(lane)).toMatchObject({ titleLines: 2, time: "start" });
  });

  it("donne une ligne au titre plutôt que de perdre les horaires sur une carte de 49 px", () => {
    expect(cardLayout(card({ height: 49, titleNeed: 2 }))).toMatchObject({
      mode: "stack",
      titleLines: 1,
      time: "range",
      paddingY: 5,
    });
  });

  it("réduit le padding avant de mettre titre et horaires sur la même ligne", () => {
    // 50 min en vue semaine: 41 px, la plus courte carte qui garde deux lignes (D047).
    const week = card({ week: true, height: height(50, WEEK_PX_PER_MINUTE), width: 64 });
    expect(cardLayout(week)).toMatchObject({ mode: "stack", paddingY: 2, time: "start" });
    // 45 min: titre et horaires passent sur la même ligne.
    expect(
      cardLayout({ ...week, width: 200, height: height(45, WEEK_PX_PER_MINUTE) }),
    ).toMatchObject({
      mode: "inline",
    });
  });

  it("met titre et horaires sur la même ligne sur une carte de 30 minutes", () => {
    const short = card({ height: height(30) });
    expect(cardLayout(short)).toMatchObject({ mode: "inline", paddingY: 0, time: "range" });
    // Le titre entier passe avant la fin du cours: le début seul quand les deux ne tiennent pas.
    expect(cardLayout({ ...short, width: 160 })).toMatchObject({ mode: "inline", time: "start" });
  });

  it("pose l'étiquette d'examen sur sa ligne, sinon en tête du titre, sinon devant les horaires", () => {
    expect(cardLayout(card({ exam: true, height: height(120) }))).toMatchObject({
      examBadge: "row",
      badgeShort: false,
    });
    expect(cardLayout(card({ exam: true, titleNeed: 2 }))).toMatchObject({
      titleLines: 2,
      examBadge: "title",
      badgeShort: false,
    });
    // Une heure: pas de ligne libre; le titre entier tient à côté de l'étiquette complète.
    expect(cardLayout(card({ exam: true, height: height(60) }))).toMatchObject({
      titleLines: 1,
      examBadge: "title",
      badgeShort: false,
    });
    // Titre trop long pour l'étiquette complète: la forme courte, le titre gardant trois lettres.
    expect(cardLayout(card({ exam: true, height: height(60), titleWidth: 160 }))).toMatchObject({
      titleLines: 1,
      examBadge: "title",
      badgeShort: true,
    });
    // Trop étroite même pour la forme courte devant trois lettres: devant les horaires.
    expect(
      cardLayout(card({ exam: true, height: height(60), width: 78, titleWidth: 160 })),
    ).toMatchObject({ examBadge: "time", badgeShort: true, time: "start", paddingX: 4 });
  });

  it("ne retire la seconde ligne du titre pour l'étiquette qu'en dernier recours", () => {
    // Deux lignes de titre: l'étiquette complète ne tient pas en tête, la courte si.
    const lane = card({ exam: true, width: 90, titleNeed: 2, height: height(75), badgeWidth: 60 });
    expect(cardLayout(lane)).toMatchObject({ titleLines: 2, examBadge: "title", badgeShort: true });
    // Même la forme courte n'a pas de place à côté de deux lignes: une ligne de titre et
    // l'étiquette, complète, sur la sienne.
    expect(cardLayout({ ...lane, badgeShortWidth: 50 })).toMatchObject({
      titleLines: 1,
      examBadge: "row",
      badgeShort: false,
    });
    // Sans place nulle part: le titre garde ses deux lignes, sans étiquette.
    expect(cardLayout({ ...lane, badgeWidth: 85, badgeShortWidth: 85 })).toMatchObject({
      titleLines: 2,
      examBadge: "none",
    });
  });

  it("réduit le padding horizontal à 4 px plutôt que de perdre l'étiquette", () => {
    // 1024 px: cours d'1 h 30 de 41 px de haut, 80 px de large; "Noté" fait 36 px.
    const card90 = card({
      exam: true,
      week: true,
      width: 80,
      height: 45,
      titleWidth: 123,
      titleMinWidth: 31,
      badgeShortWidth: 36,
      startWidth: 31,
    });
    expect(cardLayout(card90)).toMatchObject({
      mode: "stack",
      examBadge: "time",
      badgeShort: true,
      paddingX: 4,
    });
  });

  it("sur une ligne, l'étiquette complète si le titre tient entier à côté, sinon courte", () => {
    const short = card({ exam: true, height: height(45) });
    expect(cardLayout(short)).toMatchObject({
      mode: "inline",
      examBadge: "title",
      badgeShort: false,
    });
    // 160 px: le titre entier tient à côté de la forme courte, pas de la complète.
    expect(cardLayout({ ...short, width: 165 })).toMatchObject({
      mode: "inline",
      examBadge: "title",
      badgeShort: true,
    });
    // Plus étroite: forme courte, titre tronqué à trois lettres au moins.
    expect(cardLayout({ ...short, width: 120 })).toMatchObject({
      mode: "inline",
      examBadge: "title",
      badgeShort: true,
      time: "start",
    });
  });

  it("serre l'étiquette courte en tête du titre plutôt que de la perdre", () => {
    // 35 minutes, voie de 74 px: la ligne n'a pas la place; deux lignes serrées si.
    const tight = card({
      exam: true,
      height: 26,
      width: 74,
      titleWidth: 93,
      startWidth: 31,
    });
    expect(cardLayout(tight)).toMatchObject({
      mode: "compact",
      examBadge: "title",
      badgeShort: true,
    });
    // Sans hauteur pour deux lignes: le titre et l'heure, le contour disant l'examen.
    expect(cardLayout({ ...tight, height: 20 })).toMatchObject({ examBadge: "none" });
  });

  it("ouvre la colonne du titre par l'étiquette dans une voie étroite", () => {
    const lane = card({
      exam: true,
      narrow: true,
      week: true,
      width: 26,
      height: height(120, WEEK_PX_PER_MINUTE),
    });
    expect(cardLayout(lane)).toMatchObject({
      vertical: true,
      time: "range",
      examBadge: "title",
      badgeShort: false,
    });
    // Moins haute: la forme courte avant de renoncer à la plage.
    expect(cardLayout({ ...lane, height: height(90, WEEK_PX_PER_MINUTE) })).toMatchObject({
      vertical: true,
      time: "range",
      examBadge: "title",
      badgeShort: true,
    });
    // Une heure: même la forme courte ne laisse pas trois lettres au titre.
    expect(cardLayout({ ...lane, height: height(60, WEEK_PX_PER_MINUTE) })).toMatchObject({
      vertical: true,
      time: "start",
      examBadge: "none",
    });
  });

  it("met les marques des cas particuliers à la suite des horaires quand elles y tiennent", () => {
    expect(cardLayout(card({ markerWidth: 24 }))).toMatchObject({ time: "range", markers: true });
    // Elles ne prennent jamais la plage entière: sans place, elles s'effacent.
    expect(cardLayout(card({ markerWidth: 24, width: 96 }))).toMatchObject({
      time: "range",
      markers: false,
    });
    expect(cardLayout(card({ markerWidth: 0 }))).toMatchObject({ markers: false });
  });

  it("écrit à la verticale, en deux colonnes, la voie étroite de la vue semaine", () => {
    // 1024 px, six jours: voie de 32 px, contour de 3 px pour un cours en cours.
    const lane = { narrow: true, week: true, width: 26, height: 85 };
    expect(cardLayout(card({ ...lane, border: 3 }))).toEqual({
      vertical: true,
      mode: "stack",
      titleLines: 1,
      time: "range",
      titleSmall: false,
      timeSize: 11,
      paddingY: 5,
      paddingX: 0,
      examBadge: "none",
      badgeShort: false,
      markers: false,
    });
    // 56 px: la plage ne tient pas dans la hauteur, le début si.
    expect(cardLayout(card({ ...lane, height: 56 }))).toMatchObject({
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
    // 41 px, 37 px intérieurs; 27 px avec 5 px de padding, 33 avec 2.
    const lane = card({ narrow: true, week: true, width: 26, height: 41 });
    expect(cardLayout(lane)).toMatchObject({ vertical: true, time: "start", paddingY: 2 });
  });

  it("n'écrit pas d'horaires qui ne tiendraient pas, même à la verticale", () => {
    const tiny = card({ narrow: true, week: true, width: 26, height: height(30) });
    expect(cardLayout(tiny)).toMatchObject({ vertical: true, time: "none", paddingY: 0 });
  });

  it("garde trois lettres au titre plutôt que l'heure à sa suite, à la verticale", () => {
    // Voie trop étroite pour deux colonnes: l'heure de début (31 px) prendrait la place du titre.
    const lane = { narrow: true, week: true, width: 20, startWidth: 31 };
    expect(cardLayout(card({ ...lane, height: height(90, WEEK_PX_PER_MINUTE) }))).toMatchObject({
      vertical: true,
      mode: "inline",
      time: "start",
    });
    expect(cardLayout(card({ ...lane, height: height(60, WEEK_PX_PER_MINUTE) }))).toMatchObject({
      vertical: true,
      time: "none",
    });
  });
});

describe("shortestTitle", () => {
  it("garde les trois premières lettres, puis les points de suspension", () => {
    expect(shortestTitle("Revue de code")).toBe(`Rev${String.fromCharCode(0x2026)}`);
    expect(shortestTitle("TP réseau")).toBe(`TP${String.fromCharCode(0x2026)}`);
    expect(shortestTitle("CTF")).toBe("CTF");
  });
});

describe("cardLayout, plus petites cartes", () => {
  // Carte de 23 px, parallèle, vue jour: 31 px pour "15:00" en 11 px, 27 en 10 px.
  const short = (metrics: Partial<CardMetrics>) =>
    card({ height: 23, titleWidth: 93, startWidth: 31, ...metrics });

  it("réduit le padding puis l'heure de début avant que le titre ne passe sous trois lettres", () => {
    // 390 px: voie de 78 px, 74 intérieurs.
    expect(cardLayout(short({ width: 74 }))).toMatchObject({
      mode: "inline",
      time: "start",
      timeSize: 10,
      paddingX: 2,
    });
    // Assez large: l'heure en 11 px et le padding de 7 px.
    expect(cardLayout(short({ width: 120 }))).toMatchObject({
      mode: "inline",
      timeSize: 11,
      paddingX: 7,
    });
  });

  it("serre titre et heure de début sur deux lignes, le titre en 10 px en dernier recours", () => {
    // 320 px: voie de 60 px, 56 intérieurs, 19 px de haut: une seule ligne n'a pas la place.
    expect(cardLayout(short({ width: 56 }))).toEqual({
      vertical: false,
      mode: "compact",
      titleLines: 1,
      titleSmall: true,
      time: "start",
      timeSize: 10,
      paddingY: 0,
      paddingX: 7,
      examBadge: "none",
      badgeShort: false,
      markers: false,
    });
  });

  it("repasse à l'horizontale la voie étroite trop courte pour l'heure de début à la verticale", () => {
    const lane = (width: number) =>
      card({ narrow: true, week: true, width, height: height(30, WEEK_PX_PER_MINUTE) });
    // 1440 px: voie de 50 px; 1024 px: voie de 32 px, le titre passe en 10 px.
    expect(cardLayout(lane(46))).toMatchObject({
      vertical: false,
      mode: "compact",
      titleSmall: false,
      paddingX: 4,
    });
    expect(cardLayout(lane(28))).toMatchObject({
      vertical: false,
      mode: "compact",
      titleSmall: true,
      paddingX: 0,
    });
  });

  it("laisse le titre seul quand même la forme serrée ne tient pas", () => {
    // Contour de 3 px d'un cours en cours: 17 px de haut pour 19 nécessaires.
    expect(cardLayout(short({ width: 56, border: 3 }))).toMatchObject({
      vertical: false,
      mode: "inline",
      time: "none",
      paddingX: 2,
    });
  });
});
