import { cssVars, fonts } from "@axolotl/kit";

export const gitdbLight = {
  "page": "#ffffff",
  "ink": "#1b1b1a",
  "ink-2": "#5d5c57",
  "ink-3": "#9a9890",
  "line": "rgb(27 27 26 / 0.12)",
  "line-2": "rgb(27 27 26 / 0.22)",
  "sel": "rgb(27 27 26 / 0.06)",
  "graph": "#e8582a",
  "add": "#26803c",
  "del": "#b8423b",
  "hunk": "#2f6f9f",
};

export const gitdbDark: Partial<typeof gitdbLight> = {
  "page": "#0c0c0b",
  "ink": "#e9e7e0",
  "ink-2": "#a3a199",
  "ink-3": "#68665f",
  "line": "rgb(255 255 255 / 0.1)",
  "line-2": "rgb(255 255 255 / 0.2)",
  "sel": "rgb(255 255 255 / 0.06)",
  "graph": "#ff7a4d",
  "add": "#7fc98a",
  "del": "#e58a80",
  "hunk": "#7fb2d9",
};

export const gitdb = { light: gitdbLight, dark: { ...gitdbLight, ...gitdbDark } };

export const gitdbCss = `
${cssVars({ ...gitdbLight, font: fonts.mono, mono: fonts.mono, sans: fonts.text })}
&[data-scheme="dark"] {
${cssVars(gitdbDark)}
}
`;
