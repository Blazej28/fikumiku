/** Where an artwork's own copy of the line art is stored (next to the coloured PNG). */
export const linePathOf = (imagePath: string) => imagePath.replace(/\.png$/, "-linie.png");
