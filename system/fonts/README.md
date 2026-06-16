# Fonts

This system ships the **licensed Aeonik family** dropped in by the user:

| Weight | File | Used by |
|---|---|---|
| 300 Light | `Aeonik-Light.ttf` | Optional light display, captions |
| 400 Regular | `Aeonik-Regular.ttf` | Body / paragraph |
| 500 Medium | `Aeonik-Medium.ttf` | Subheadings, eyebrows, button text |
| 700 Bold | `Aeonik-Bold.ttf` | Titles, headings, display |
| 900 Black | `Aeonik-Black.ttf` | Extra-loud display moments |

The `@font-face` block at the top of `colors_and_type.css` wires all five to the `Aeonik` family name. Weights that aren't explicitly declared (e.g. 600 SemiBold) auto-fall-back to the nearest declared weight, so the three-tier type classes work without any code changes.

## Hangul

Hangul is still served by **Pretendard** (CDN) as a stand-in for Aeonik Hangul. Drop the licensed `.ttf` / `.woff2` files in this folder and add matching `@font-face` declarations under `font-family: "Aeonik"` (or a dedicated `"Aeonik Hangul"` family if you'd rather keep them separate) when those files arrive.

## Mono

JetBrains Mono via Google Fonts. Replace with a licensed mono face if the brand prefers one.
