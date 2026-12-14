import { describe, expect, it } from "vitest";
import type { Course } from "./snapshot.ts";
import { effectiveFilter, filterUseless, visibleOn } from "./uselessFilter.ts";

function course(uid: string, classId: Course["classId"], start: string, end: string, extra = {}) {
  return {
    uid,
    classId,
    title: "Réseaux",
    start,
    end,
    rooms: [],
    teacher: "",
    activityType: "",
    graded: false,
    online: false,
    onlineUrl: "",
    description: "",
    isExam: false,
    allDay: false,
    ...extra,
  } as Course;
}

const DAY = "2026-12-09";
const at = (time: string) => `${DAY}T${time}:00+01:00`;

describe("filterUseless", () => {
  it("est sans objet un jour sans cours pour les deux classes", () => {
    expect(filterUseless([], DAY)).toBe("empty");
    const other = course("a", "cyber", "2026-12-10T08:00:00+01:00", "2026-12-10T10:00:00+01:00");
    expect(filterUseless([other], DAY)).toBe("empty");
  });

  it("est sans objet quand les classes ont exactement les mêmes cours", () => {
    const courses = [
      course("a", "cyber", at("08:00"), at("10:00")),
      course("a", "dev", at("08:00"), at("10:00")),
      course("b", "dev", at("14:00"), at("16:00")),
      course("b", "cyber", at("14:00"), at("16:00")),
    ];
    expect(filterUseless(courses, DAY)).toBe("same");
  });

  it("compte les périodes comme des cours", () => {
    const period = (classId: Course["classId"]) =>
      course("p", classId, "2026-12-09T00:00:00+01:00", "2026-12-10T00:00:00+01:00", {
        allDay: true,
      });
    expect(filterUseless([period("cyber"), period("dev")], DAY)).toBe("same");
    expect(filterUseless([period("cyber")], DAY)).toBeNull();
  });

  it("sert quand une seule classe a cours", () => {
    expect(filterUseless([course("a", "dev", at("08:00"), at("10:00"))], DAY)).toBeNull();
  });

  it("sert quand le même UID n'a pas les mêmes horaires", () => {
    const courses = [
      course("a", "cyber", at("08:00"), at("10:00")),
      course("a", "dev", at("08:00"), at("11:00")),
    ];
    expect(filterUseless(courses, DAY)).toBeNull();
  });

  it("sert quand les classes ont chacune un cours différent", () => {
    const courses = [
      course("a", "cyber", at("08:00"), at("10:00")),
      course("b", "dev", at("08:00"), at("10:00")),
    ];
    expect(filterUseless(courses, DAY)).toBeNull();
  });

  it("sert quand l'une a un cours de plus", () => {
    const courses = [
      course("a", "cyber", at("08:00"), at("10:00")),
      course("a", "dev", at("08:00"), at("10:00")),
      course("b", "dev", at("14:00"), at("16:00")),
    ];
    expect(filterUseless(courses, DAY)).toBeNull();
  });
});

describe("effectiveFilter", () => {
  const same = [
    course("a", "cyber", at("08:00"), at("10:00")),
    course("a", "dev", at("08:00"), at("10:00")),
  ];
  const differ = [course("a", "cyber", at("08:00"), at("10:00"))];

  it("n'applique pas le filtre quand il est sans objet", () => {
    expect(effectiveFilter(same, DAY, "cyber")).toBeNull();
    expect(effectiveFilter([], DAY, "dev")).toBeNull();
  });

  it("garde le filtre quand les classes diffèrent", () => {
    expect(effectiveFilter(differ, DAY, "cyber")).toBe("cyber");
    expect(effectiveFilter(differ, DAY, null)).toBeNull();
  });
});

describe("visibleOn", () => {
  it("ne montre que la classe filtrée", () => {
    const courses = [
      course("a", "cyber", at("08:00"), at("10:00")),
      course("b", "dev", at("08:00"), at("10:00")),
    ];
    expect(visibleOn(courses, DAY, "dev").map((c) => c.uid)).toEqual(["b"]);
    expect(visibleOn(courses, DAY, null)).toHaveLength(2);
  });
});
