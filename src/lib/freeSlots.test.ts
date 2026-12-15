import { describe, expect, it } from "vitest";
import {
  bandFade,
  dinoPills,
  formatAxisMinutes,
  freeBands,
  freeSlots,
  hasPill,
  pickPillForm,
  pillSizeForHeight,
} from "./freeSlots.ts";
import { type Axis, BASE_AXIS, axisFor } from "./dayLayout.ts";
import type { Course } from "./snapshot.ts";

const DATE = "2026-12-09";

const course = (classId: Course["classId"], start: string, end: string, date = DATE): Course => ({
  uid: `${classId}-${date}-${start}`,
  classId,
  title: "Cours",
  start: `${date}T${start}:00+01:00`,
  end: `${end < start ? "2026-12-10" : date}T${end}:00+01:00`,
  rooms: [],
  teacher: "",
  activityType: "",
  graded: false,
  online: false,
  onlineUrl: "",
  description: "",
  isExam: false,
  allDay: false,
});

/** Créneaux en heures lisibles pour comparer simplement. */
const labels = (courses: Course[]) => {
  const axis = axisFor(courses, [DATE]);
  return freeSlots(courses, DATE, axis).map(
    (s) => `${formatAxisMinutes(s.from, axis)}-${formatAxisMinutes(s.to, axis)}`,
  );
};

/** Axe étendu de 8:00 à minuit. */
const FULL: Axis = { start: 8, end: 24 };

describe("freeSlots", () => {
  it("ne laisse aucun créneau quand une classe est en période ce jour-là", () => {
    const entreprise: Course = {
      ...course("cyber", "00:00", "22:45", "2026-12-07"),
      title: "ENTREPRISE",
      end: "2026-12-11T22:45:00+01:00",
      allDay: true,
    };
    expect(labels([entreprise, course("dev", "09:00", "10:30")])).toEqual([]);
    expect(labels([entreprise])).toEqual([]);
    // Le lendemain de la fin, les créneaux reviennent
    const after = [entreprise, course("dev", "09:00", "10:30", "2026-12-12")];
    expect(freeSlots(after, "2026-12-12", BASE_AXIS)).toHaveLength(2);
  });

  it("garde les intervalles où aucune des deux classes n'a cours", () => {
    expect(
      labels([
        course("cyber", "08:00", "10:00"),
        course("dev", "09:00", "10:30"),
        course("cyber", "10:15", "12:15"),
        course("dev", "10:45", "12:00"),
        course("dev", "13:30", "15:30"),
        course("cyber", "14:00", "16:00"),
        course("dev", "16:00", "17:30"),
      ]),
    ).toEqual(["12:15-13:30", "17:30-20:00"]);
  });

  it("fusionne les cours qui se chevauchent ou se suivent sans pause", () => {
    expect(
      labels([
        course("cyber", "09:00", "12:00"),
        course("dev", "10:00", "11:00"),
        course("dev", "12:00", "14:00"),
        course("cyber", "14:00", "16:00"),
      ]),
    ).toEqual(["08:00-09:00", "16:00-20:00"]);
  });

  it("va jusqu'à la fin de l'axe, étendu par les cours du soir jusqu'à minuit", () => {
    expect(labels([course("cyber", "08:00", "18:00"), course("dev", "20:00", "22:30")])).toEqual([
      "18:00-20:00",
      "22:30-23:00",
    ]);
    expect(labels([course("dev", "08:00", "23:30")])).toEqual(["23:30-00:00"]);
    expect(labels([course("dev", "08:00", "23:31")])).toEqual([]);
  });

  it("ouvre l'axe avec le premier cours et rogne à minuit le cours qui déborde", () => {
    expect(labels([course("cyber", "07:00", "09:00"), course("dev", "18:00", "00:30")])).toEqual([
      "09:00-18:00",
    ]);
    expect(labels([course("dev", "06:00", "07:30"), course("cyber", "20:00", "21:00")])).toEqual([
      "07:30-20:00",
    ]);
  });

  it("ignore un intervalle de 29 minutes et garde celui de 30 minutes", () => {
    expect(
      labels([
        course("cyber", "08:00", "10:00"),
        course("dev", "10:29", "12:00"),
        course("cyber", "12:30", "19:30"),
      ]),
    ).toEqual(["12:00-12:30", "19:30-20:00"]);
    expect(labels([course("cyber", "08:00", "23:31")])).toEqual([]);
  });

  it("ne produit aucune bande un jour sans cours", () => {
    expect(freeSlots([], DATE, BASE_AXIS)).toEqual([]);
    expect(freeSlots([course("cyber", "08:00", "10:00", "2026-12-10")], DATE, BASE_AXIS)).toEqual(
      [],
    );
  });

  it("lit les horaires à l'heure de Paris en été", () => {
    const summer: Course = {
      ...course("dev", "08:00", "10:00"),
      start: "2026-07-01T06:00:00Z",
      end: "2026-07-01T17:00:00Z",
    };
    expect(freeSlots([summer], "2026-07-01", BASE_AXIS)).toEqual([{ from: 660, to: 720 }]);
  });
});

describe("formatAxisMinutes", () => {
  it("affiche l'heure sur 24 h avec deux chiffres, minuit en 00:00", () => {
    expect(formatAxisMinutes(0, FULL)).toBe("08:00");
    expect(formatAxisMinutes(255, FULL)).toBe("12:15");
    expect(formatAxisMinutes(720, FULL)).toBe("20:00");
    expect(formatAxisMinutes(960, FULL)).toBe("00:00");
    expect(formatAxisMinutes(30, { start: 7, end: 20 })).toBe("07:30");
  });
});

describe("hasPill", () => {
  const span = (minutes: number, from = 240) => ({ from, to: from + minutes });

  it("donne une pastille à chaque bande en vue jour, à partir d'une heure au milieu du jour en vue semaine", () => {
    expect(hasPill(span(30), FULL)).toBe(true);
    expect(hasPill(span(45), FULL, true)).toBe(false);
    expect(hasPill(span(60), FULL, true)).toBe(true);
  });

  it("garde la pastille d'un créneau court qui ouvre ou ferme la journée, en vue semaine aussi (D058)", () => {
    expect(hasPill(span(30, 0), FULL, true)).toBe(true);
    // Fermeture: l'axe 8:00-24:00 compte 960 minutes.
    expect(hasPill(span(30, 930), FULL, true)).toBe(true);
    expect(hasPill(span(30, 690), BASE_AXIS, true)).toBe(true);
    expect(hasPill(span(30, 689), BASE_AXIS, true)).toBe(false);
  });
});

describe("pillSizeForHeight", () => {
  it("garde la taille prévue quand la pastille tient dans la bande", () => {
    // Horaires seuls à 11 px: 1,36 em + 2 px de contour = 17 px.
    expect(pillSizeForHeight("plain", 17)).toBe(11);
    // Grand dino à 11 px: 2 em + 2 px = 24 px.
    expect(pillSizeForHeight("large", 24)).toBe(11);
    expect(pillSizeForHeight("plain", 17, true)).toBe(10);
  });

  it("réduit la taille par pas de 0,5 px jusqu'à 10 px, puis renonce", () => {
    expect(pillSizeForHeight("plain", 16.3)).toBe(10.5);
    expect(pillSizeForHeight("plain", 16)).toBe(10);
    expect(pillSizeForHeight("plain", 15.6)).toBe(10);
    expect(pillSizeForHeight("plain", 15)).toBeNull();
    // Avec le petit dino (1,2 em + 0,36 em): 17,6 px à 10 px.
    expect(pillSizeForHeight("small", 17.6)).toBe(10);
    expect(pillSizeForHeight("small", 17)).toBeNull();
    expect(pillSizeForHeight("startDino", 17)).toBeNull();
  });

  it("donne à une forme compacte la hauteur de son texte, sans contour ni marge (#169)", () => {
    expect(pillSizeForHeight("compact", 11)).toBe(11);
    expect(pillSizeForHeight("compact", 11, true)).toBe(10);
    expect(pillSizeForHeight("compact", 10.5)).toBe(10.5);
    expect(pillSizeForHeight("compactStart", 10)).toBe(10);
    expect(pillSizeForHeight("compact", 9.9)).toBeNull();
    // La forme qui précède (15,6 px) laisse la place à la compacte juste en dessous.
    expect(pillSizeForHeight("plain", 15)).toBeNull();
    expect(pillSizeForHeight("compact", 15)).toBe(11);
  });
});

describe("pickPillForm", () => {
  it("borne la taille par la hauteur de la bande, et laisse le dino avant les horaires", () => {
    const all = { large: fits, small: fits, plain: fits, startDino: fits, start: fits };
    // 17 px: le petit dino n'y tient pas à 10 px, les horaires seuls y tiennent à 11 px.
    expect(pickPillForm(all, { height: 17 })).toEqual({ form: "plain", style: undefined });
    // 16,3 px: horaires seuls réduits à 10,5 px.
    expect(pickPillForm(all, { height: 16.3 })).toEqual({
      form: "plain",
      style: { fontSize: "10.5px" },
    });
    // 18,5 px: le petit dino tient à 10,5 px.
    expect(pickPillForm({ ...all, large: null }, { height: 18.5 })).toEqual({
      form: "small",
      style: { fontSize: "10.5px" },
    });
    // La plus petite des deux tailles l'emporte: largeur à 10,5 px, hauteur à 10 px.
    const reduced = { short: false, style: { fontSize: "10.5px", lineHeight: "normal" } };
    expect(pickPillForm({ ...all, plain: reduced }, { height: 15.6 }).style).toEqual({
      fontSize: "10px",
    });
    // Sous 15,6 px, aucune forme: la pastille est omise.
    expect(pickPillForm(all, { height: 15 })).toEqual({ form: "none" });
  });

  const fits = { short: false };
  const reduced = { short: false, style: { fontSize: "10.5px", lineHeight: "normal" } };
  const short = { short: true };
  const none = { large: null, small: null, plain: short, startDino: null, start: short };

  it("garde la forme complète, dino de 18 px compris, quand elle tient", () => {
    const all = { large: fits, small: fits, plain: fits, startDino: fits, start: fits };
    expect(pickPillForm(all)).toEqual({ form: "large", style: undefined });
  });

  it("la réduit jusqu'à la taille minimale, sans toucher à l'interligne", () => {
    expect(pickPillForm({ ...none, large: reduced, small: reduced })).toEqual({
      form: "large",
      style: { fontSize: "10.5px" },
    });
  });

  it("rapetisse le dino avant d'ôter quoi que ce soit, puis retire le dino sous 12 px de reste", () => {
    const base = { large: short, small: fits, plain: fits, startDino: fits, start: fits };
    expect(pickPillForm(base).form).toBe("small");
    expect(pickPillForm({ ...base, small: reduced })).toEqual({
      form: "small",
      style: { fontSize: "10.5px" },
    });
    // Les horaires passent avant le dino: sans place pour les deux, le dino s'en va.
    expect(pickPillForm({ ...base, small: short }).form).toBe("plain");
    expect(pickPillForm({ ...base, small: short, plain: reduced })).toEqual({
      form: "plain",
      style: { fontSize: "10.5px" },
    });
  });

  it("abrège à l'heure de début, avec son dino tant qu'il a 12 px, puis sans", () => {
    const base = { large: short, small: short, plain: short, startDino: fits, start: fits };
    expect(pickPillForm(base).form).toBe("startDino");
    expect(pickPillForm({ ...base, startDino: short }).form).toBe("start");
  });

  it("n'a pas de forme avec dino quand la bande n'en a pas", () => {
    expect(pickPillForm({ ...none, plain: fits, start: fits }).form).toBe("plain");
    expect(pickPillForm({ ...none, start: fits }).form).toBe("start");
  });

  it("ferme la chaîne par la forme compacte, horaires puis heure de début, quand start n'a plus la hauteur (#169)", () => {
    const all = {
      large: fits,
      small: fits,
      plain: fits,
      startDino: fits,
      start: fits,
      compact: fits,
      compactStart: fits,
    };
    // 15,5 px: aucune forme à contour, les horaires compacts tiennent à 11 px.
    expect(pickPillForm(all, { height: 15.5 })).toEqual({ form: "compact", style: undefined });
    expect(pickPillForm(all, { height: 15.5, week: true })).toEqual({
      form: "compact",
      style: undefined,
    });
    // 10,5 px: réduits au pas de 0,5 px.
    expect(pickPillForm(all, { height: 10.5 })).toEqual({
      form: "compact",
      style: { fontSize: "10.5px" },
    });
    // Trop larges, les horaires cèdent à l'heure de début compacte.
    expect(pickPillForm({ ...all, compact: short }, { height: 12 }).form).toBe("compactStart");
    // Sous 10 px, même la forme compacte ne tient pas: aucune pastille.
    expect(pickPillForm(all, { height: 9.9 })).toEqual({ form: "none" });
    expect(pickPillForm({ ...all, compact: short, compactStart: short }, { height: 12 }).form).toBe(
      "none",
    );
    // Elle n'apparaît que quand start ne tient plus: à 15,6 px, il passe avant.
    expect(pickPillForm(all, { height: 15.6 }).form).toBe("plain");
    expect(pickPillForm({ ...all, plain: short }, { height: 15.6 }).form).toBe("start");
  });

  it("omet la pastille plutôt que de la trancher", () => {
    expect(pickPillForm(none)).toEqual({ form: "none" });
    const all = { large: short, small: short, plain: short, startDino: short, start: short };
    expect(pickPillForm(all)).toEqual({ form: "none" });
  });
});

describe("freeBands", () => {
  /** Boîte, dessin, pastille et dino de chaque bande du jour. */
  const bands = (courses: Course[], scale: number, week = false) =>
    freeBands(courses, DATE, scale, BASE_AXIS, week).map(({ box, drawn, pill, dino }) => ({
      ...box,
      drawn,
      pill,
      dino,
    }));

  it("laisse 8 px entre une bande et les cartes qui l'encadrent", () => {
    // 1 px par minute: la carte de 8:00-9:00 finit à 52 px, la bande de 9:00 commence à 60.
    expect(bands([course("cyber", "08:00", "09:00"), course("dev", "10:00", "11:00")], 1)).toEqual([
      { top: 60, height: 52, drawn: true, pill: true, dino: true },
      { top: 180, height: 540, drawn: true, pill: true, dino: true },
    ]);
  });

  it("commence 8 px sous une carte relevée à sa hauteur minimale (#116)", () => {
    // 0.5 px par minute: 9:00-9:30 fait 15 px, relevés à 26 (30 à 56 px); la bande suit à 64.
    const short = course("cyber", "09:00", "09:30");
    const [, tall] = bands([short, course("dev", "11:30", "12:00")], 0.5);
    expect(tall).toEqual({ top: 64, height: 33, drawn: true, pill: true, dino: true });
    // Assez haute pour la pastille à 10 px (#156), la bande la garde.
    const [, low] = bands([short, course("dev", "11:00", "12:00")], 0.5);
    expect(low).toEqual({ top: 64, height: 18, drawn: true, pill: true, dino: true });
    // Plus courte que la pastille réduite, la bande garde la forme compacte, sans dino (#169).
    const [, tiny] = bands([short, course("dev", "10:45", "12:00")], 0.5);
    expect(tiny).toEqual({ top: 64, height: 11, drawn: true, pill: true, dino: false });
    // Sous les 10 px du texte compact, elle perd sa pastille plutôt que de la trancher.
    const [, thin] = bands([short, course("dev", "10:40", "12:00")], 0.5);
    expect(thin).toEqual({ top: 64, height: 8, drawn: true, pill: false, dino: false });
    // Plus courte encore, elle n'est plus dessinée: seul un lecteur d'écran l'annonce.
    const [, none] = bands([short, course("dev", "10:30", "12:00")], 0.5);
    expect(none).toEqual({ top: 64, height: 3, drawn: false, pill: false, dino: false });
  });

  it("finit 8 px au-dessus d'une carte remontée en bas de l'axe", () => {
    // 0.4 px par minute, axe de 288 px: 19:30-20:00 remonte à 254 px, la bande finit à 246.
    const [, before] = bands(
      [course("cyber", "16:00", "18:00"), course("dev", "19:30", "20:00")],
      0.4,
    );
    expect(before).toMatchObject({ top: 240, height: 6, drawn: false, pill: false, dino: false });
  });

  it("fait aller jusqu'à la borne de l'axe la bande qui ferme la journée, qui garde 8 px de plus que les autres (D067)", () => {
    const day = [course("cyber", "08:30", "19:30"), course("dev", "09:00", "19:30")];
    for (const scale of [0.4, 0.55, 0.7, 0.86, 1.2]) {
      const [open, close] = freeBands(day, DATE, scale, BASE_AXIS);
      const axisEnd = Math.round(720 * scale);
      expect(close!.box.top + close!.box.height, String(scale)).toBe(axisEnd);
      // La bande d'ouverture, elle, laisse 8 px avant le premier cours.
      expect(open!.box.top + open!.box.height, String(scale)).toBe(Math.round(30 * scale) - 8);
    }
    // Un créneau du milieu de la journée garde l'espace avant la carte qui le suit.
    const [middle] = freeBands(
      [course("cyber", "08:00", "09:00"), course("dev", "10:00", "11:00")],
      DATE,
      1,
      BASE_AXIS,
    );
    expect(middle!.box.top + middle!.box.height).toBe(112);
  });

  it("ne pose qu'en vue jour la pastille d'une bande de moins d'une heure au milieu du jour, et compte les dinos", () => {
    const day = [course("cyber", "08:00", "09:00"), course("dev", "09:45", "20:00")];
    expect(bands(day, 1, true)[0]).toMatchObject({ drawn: true, pill: false, dino: false });
    expect(bands(day, 1)[0]).toMatchObject({ drawn: true, pill: true, dino: true });
    expect(dinoPills(day, DATE, 1, BASE_AXIS)).toBe(1);
    expect(dinoPills(day, DATE, 1, BASE_AXIS, true)).toBe(0);
  });

  it("garde en vue semaine la pastille d'un créneau de 30 minutes qui ouvre ou ferme la journée (#167)", () => {
    const day = [course("cyber", "08:30", "19:30"), course("dev", "09:00", "19:30")];
    // 8:00-8:30 ouvre la journée, 19:30-20:00 la ferme; 8 px de moins que sa durée séparent la
    // première du cours voisin, la dernière n'en perd aucun: elle va jusqu'à la borne de l'axe (D068).
    for (const scale of [0.8, 0.9, 1, 1.2]) {
      for (const week of [false, true]) {
        const [open, close] = freeBands(day, DATE, scale, BASE_AXIS, week);
        expect(open, `${scale} ${week}`).toMatchObject({ drawn: true, pill: true });
        expect(close, `${scale} ${week}`).toMatchObject({ drawn: true, pill: true });
      }
    }
    // Sous la hauteur de la plus petite pastille (15,6 px), vue semaine comme vue jour, la forme
    // compacte la remplace (#169), jusqu'à 10 px; plus bas, elle est omise.
    for (const week of [false, true]) {
      const [open] = freeBands(day, DATE, 0.7, BASE_AXIS, week);
      expect(open, String(week)).toMatchObject({ drawn: true, pill: true, compact: true });
      const [thin] = freeBands(day, DATE, 0.55, BASE_AXIS, week);
      expect(thin, String(week)).toMatchObject({ drawn: true, pill: false, compact: false });
      // La même échelle donne à la bande de fermeture ces 8 px de plus: les horaires seuls y tiennent.
      const [, close] = freeBands(day, DATE, 0.7, BASE_AXIS, week);
      expect(close, String(week)).toMatchObject({ drawn: true, pill: true, compact: false });
      const [, shut] = freeBands(day, DATE, 0.55, BASE_AXIS, week);
      expect(shut, String(week)).toMatchObject({ drawn: true, pill: true, compact: false });
    }
    // Assez haute pour les horaires seuls, la bande n'est pas compacte.
    expect(freeBands(day, DATE, 0.9, BASE_AXIS)[0]).toMatchObject({ pill: true, compact: false });
  });

  it("ne change rien aux créneaux courts du milieu de la journée en vue semaine", () => {
    const day = [course("cyber", "08:00", "12:00"), course("dev", "12:45", "20:00")];
    expect(freeBands(day, DATE, 1, BASE_AXIS, true)[0]).toMatchObject({ drawn: true, pill: false });
    expect(freeBands(day, DATE, 1, BASE_AXIS, false)[0]).toMatchObject({ drawn: true, pill: true });
  });
});

describe("bandFade", () => {
  it("laisse pleine une bande entre deux cours", () => {
    expect(bandFade({ from: 255, to: 330 }, 62, FULL)).toEqual({ top: 0, bottom: 0 });
  });

  it("estompe vers minuit le créneau qui ferme la journée, opaque sur 48 px", () => {
    expect(bandFade({ from: 570, to: 960 }, 332, FULL)).toEqual({ top: 0, bottom: 284 });
  });

  it("suit la fin de l'axe: sur 8:00-20:00, le créneau qui ferme la journée finit à 20:00", () => {
    expect(bandFade({ from: 570, to: 720 }, 120, BASE_AXIS)).toEqual({ top: 0, bottom: 72 });
    expect(bandFade({ from: 570, to: 720 }, 120, FULL)).toEqual({ top: 0, bottom: 0 });
  });

  it("estompe vers 8:00 le créneau qui ouvre la journée", () => {
    expect(bandFade({ from: 0, to: 60 }, 49, FULL)).toEqual({ top: 25, bottom: 0 });
  });

  it("garde opaque la moitié d'une bande courte, et le milieu d'une bande qui touche les deux bornes", () => {
    expect(bandFade({ from: 930, to: 960 }, 23, FULL)).toEqual({ top: 0, bottom: 12 });
    expect(bandFade({ from: 0, to: 960 }, 823, FULL)).toEqual({ top: 387.5, bottom: 387.5 });
  });
});
