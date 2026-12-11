/**
 * Segment choisi d'une pastille (vue, semaine): un pseudo-élément plein encre reprend le
 * libellé (`data-label`) par-dessus le segment et apparaît ou s'efface en fondu. Seule
 * l'opacité bouge (D040). Son texte a une alternative vide (`/ ""`): le libellé n'est lu
 * qu'une fois, et ni la recherche ni la copie ne le doublent. `isolate` le garde dans son
 * calque: l'opacité qui revient à 1 ne refait pas la mise en page.
 */
export const SEGMENT_FILL =
  "after:pointer-events-none after:absolute after:inset-0 after:isolate after:flex after:items-center after:justify-center after:rounded-[inherit] after:bg-encre after:text-fond after:opacity-0 after:transition-opacity after:duration-150 after:ease-out aria-pressed:after:opacity-100 motion-reduce:after:transition-none";
