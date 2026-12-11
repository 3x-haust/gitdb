import { cssVars, fonts } from "@axolotl/kit";

export const gitdbLight = {
  "page": "#ffffff",
  "panel": "#ffffff",
  "wash": "#f7f6f3",
  "ink": "#151412",
  "ink-2": "#57544e",
  "ink-3": "#8c887f",
  "line": "rgb(21 20 18 / 0.1)",
  "line-2": "rgb(21 20 18 / 0.2)",
  "sel": "rgb(21 20 18 / 0.05)",
  "accent": "#d9481f",
  "on-accent": "#ffffff",
  "add": "#2c7a3f",
};

export const gitdbDark: Partial<typeof gitdbLight> = {
  "page": "#11100e",
  "panel": "#1a1916",
  "wash": "#161513",
  "ink": "#efece5",
  "ink-2": "#aaa69c",
  "ink-3": "#76726a",
  "line": "rgb(255 255 255 / 0.09)",
  "line-2": "rgb(255 255 255 / 0.18)",
  "sel": "rgb(255 255 255 / 0.06)",
  "accent": "#ff7a4d",
  "on-accent": "#1a0d08",
  "add": "#86cc93",
};

export const gitdb = { light: gitdbLight, dark: { ...gitdbLight, ...gitdbDark } };

export const gitdbCss = `
${cssVars({ ...gitdbLight, mono: fonts.mono, sans: fonts.text, display: fonts.display, head: `"GitDB Black Han Sans", ${fonts.text}` })}
&[data-scheme="dark"] {
${cssVars(gitdbDark)}
}
`;

export const fontFace = `
@font-face {
  font-family: "GitDB Black Han Sans";
  src: url("/projects/gitdb/fonts/black-han-sans.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
`;
