import { cssVars, fonts } from "@axolotl/kit";

export const gitdbLight = {
  "page": "#f6f5f1",
  "panel": "#edece6",
  "surface": "#ffffff",
  "ink": "#131312",
  "ink-2": "#5f5e58",
  "ink-3": "#9b998f",
  "line": "rgb(19 19 18 / 0.1)",
  "line-2": "rgb(19 19 18 / 0.18)",
  "btn": "#e6e4dd",
  "btn-hover": "#dcdad2",
  "accent": "#df4f26",
  "accent-soft": "rgb(223 79 38 / 0.1)",
  "ok": "#2b8a57",
  "code": "#151514",
  "code-line": "rgb(255 255 255 / 0.08)",
  "code-ink": "#e9e7df",
  "code-dim": "#8d8b83",
  "tok-key": "#ff8a63",
  "tok-str": "#a6d189",
  "tok-fn": "#8fc7ff",
  "tok-num": "#e5c07b",
  "bar-local": "#131312",
  "bar-gh": "#df4f26",
  "grid": "rgb(19 19 18 / 0.045)",
};

export const gitdbDark: Partial<typeof gitdbLight> = {
  "page": "#0d0d0c",
  "panel": "#161615",
  "surface": "#1c1c1a",
  "ink": "#efede6",
  "ink-2": "#a5a39a",
  "ink-3": "#6f6d66",
  "line": "rgb(255 255 255 / 0.08)",
  "line-2": "rgb(255 255 255 / 0.16)",
  "btn": "#232321",
  "btn-hover": "#2c2c29",
  "accent": "#ff7a4d",
  "accent-soft": "rgb(255 122 77 / 0.12)",
  "ok": "#6fd79a",
  "code": "#121211",
  "code-line": "rgb(255 255 255 / 0.07)",
  "bar-local": "#efede6",
  "bar-gh": "#ff7a4d",
  "grid": "rgb(255 255 255 / 0.035)",
};

export const gitdb = { light: gitdbLight, dark: { ...gitdbLight, ...gitdbDark } };

export const gitdbCss = `
${cssVars({ ...gitdbLight, font: fonts.text, display: fonts.display, mono: fonts.mono })}
&[data-scheme="dark"] {
${cssVars(gitdbDark)}
}
`;
