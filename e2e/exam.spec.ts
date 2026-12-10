import { expect, test, type Page } from "@playwright/test";
import { isWide, unlock } from "./unlock.ts";

// Démonstration du mercredi 9 décembre: Partiel Cryptographie est le seul examen du jour.
async function openAt(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await unlock(page);
}

test("un examen a un contour tireté rose de 2 px et une pastille Examen en haut", async ({
  page,
}) => {
  await openAt(page, "2026-12-09T09:00:00+01:00");
  // Vue semaine: le QCM Bases de données du jeudi 10 est aussi affiché.
  await expect(page.getByRole("button", { name: /^(Cyber|Dev), Examen, / })).toHaveCount(
    isWide(page) ? 2 : 1,
  );
  const exam = page.getByRole("button", { name: /^Cyber, Examen, Partiel Cryptographie/ });
  await expect(exam).toHaveAccessibleName(
    "Cyber, Examen, Partiel Cryptographie, 10:15 - 12:15, Amphi 4",
  );
  for (const side of ["top", "right", "bottom", "left"]) {
    await expect(exam).toHaveCSS(`border-${side}-style`, "dashed");
    await expect(exam).toHaveCSS(`border-${side}-width`, "2px");
    await expect(exam).toHaveCSS(`border-${side}-color`, "rgb(255, 46, 136)");
  }

  const badge = exam.getByText("Examen", { exact: true });
  await expect(badge).toBeVisible();
  await expect(badge).toHaveCSS("background-color", "rgb(255, 46, 136)");
  await expect(badge).toHaveCSS("color", "rgb(23, 19, 26)");
  const badgeBox = (await badge.boundingBox())!;
  const titleBox = (await exam.getByText("Partiel Cryptographie", { exact: true }).boundingBox())!;
  expect(badgeBox.y + badgeBox.height).toBeLessThanOrEqual(titleBox.y);
});

test("un cours ordinaire garde son contour plein sans pastille", async ({ page }) => {
  await openAt(page, "2026-12-09T09:00:00+01:00");
  const course = page.getByRole("button", { name: /^Cyber, Réseaux avancés, 08:00/ });
  await expect(course).toHaveCSS("border-top-style", "solid");
  await expect(course.getByText("Examen", { exact: true })).toHaveCount(0);
});

for (const scheme of ["light", "dark"] as const) {
  test(`un examen passé reste estompé sans pâlir sa pastille (thème ${scheme === "light" ? "clair" : "sombre"})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openAt(page, "2026-12-09T13:00:00+01:00");
    const exam = page.getByRole("button", { name: /^Cyber, Examen, Partiel Cryptographie/ });
    await expect(exam.getByText("Partiel Cryptographie", { exact: true })).toHaveCSS(
      "opacity",
      "0.72",
    );
    await expect(exam.getByText("10:15 - 12:15", { exact: true })).toHaveCSS("opacity", "0.72");
    // Encre sombre sur rose à pleine opacité: 5.2:1 (docs/DESIGN.md)
    await expect(exam).toHaveCSS("opacity", "1");
    const badge = exam.getByText("Examen", { exact: true });
    await expect(badge).toHaveCSS("opacity", "1");
    await expect(badge).toHaveCSS("background-color", "rgb(255, 46, 136)");
    await expect(badge).toHaveCSS("color", "rgb(23, 19, 26)");
    await expect(exam).toHaveCSS("border-top-style", "dashed");
  });
}
