# PawWork by Eobart

**A Russian & European community edition of PawWork — an open-source desktop AI agent for documents, files and everyday tasks.**

[Русская версия](README.md) · [Original PawWork README](README_UPSTREAM.md) · [PawWork upstream](https://github.com/Astro-Han/pawwork)

> This is an unofficial fork of [Astro-Han/pawwork](https://github.com/Astro-Han/pawwork) aimed at Russian-speaking and European users. It is not affiliated with the PawWork authors or DeepSeek.

## Idea

PawWork is a free, open-source desktop agent built on DeepSeek Harness (DSH): no terminal required, bring your own model API key, with Office document skills, web search and scheduled automations.

This fork focuses on practical document workflows and a comfortable experience for Russian- and European-speaking users:

- **full Russian UI localization**;
- **PDF and study plugins**;
- **Slovak keyboard plugin** for typing diacritics — useful across European languages;
- simple workflows for everyday documents: fill PDF workbooks, review assignments, prepare materials.

## What Is Included

### Russian localization

- PawWork interface translated into Russian (~2500 UI strings: menus, settings, plugins, automations, updates, dialogs).
- Translation dictionary: [`locales/ru/ru-locale-map.json`](locales/ru/ru-locale-map.json); details: [`locales/ru/README.md`](locales/ru/README.md).
- Switch language in the app: **Settings → General → Language → Русский**.

> The dictionary and patches are currently applied to the installed PawWork build. The fork repository contains the dictionary and documentation; full integration into the build pipeline is the next step.

### Document plugins

The [`plugins/`](plugins/) folder contains three plugins by the fork author:

| Plugin | Purpose |
|---|---|
| [`pdf-answers-plugin`](plugins/pdf-answers-plugin/) | **PDF Answers** — opens a PDF in the right sidebar, lets you place marks, insert answers and drawings into the PDF, and plays embedded audio. |
| [`pdf-teacher-plugin`](plugins/pdf-teacher-plugin/) | **PDF Teacher** — a teacher review layer over filled PDF workbooks: checks answers, stores verdicts, and builds a separate checked PDF (`*.checked.pdf`) without touching the original. |
| [`sk-keyboard-plugin`](plugins/sk-keyboard-plugin/) | **Slovak Keyboard** — types accented letters with `Alt` + letter, cycling variants on repeated presses. |

See [`plugins/README.md`](plugins/README.md) and each plugin's README for installation and usage details.

## Who It Is For

- Russian-speaking users who want a ready AI document agent in their language.
- European users working with PDFs, learning materials and multilingual input.
- Anyone interested in how PawWork/DSH plugins work and in building document-focused solutions.

## Installation

Install the base PawWork application from [upstream releases](https://github.com/Astro-Han/pawwork/releases/latest) (Windows x64 / macOS).

Install plugins from this repository as local bundle plugins:

1. Install plugin dependencies if needed (PDF plugins use `pnpm`):

   ```bash
   cd plugins/pdf-answers-plugin
   pnpm install --config.node-linker=hoisted
   ```

2. In PawWork open **Plugins → Add plugin → local directory** and provide the **absolute path** to the plugin folder, e.g.:

   ```text
   E:\Sync\PawWork\plugins\pdf-answers-plugin
   ```

3. Enable the plugin in the installed plugins list.

Building from upstream source is documented in [CONTRIBUTING.md](CONTRIBUTING.md). Requires Node.js 24 and pnpm 11.

## Repository Layout

```text
.
├── packages/              # PawWork code (upstream)
├── skills/                # Office/PDF skills (upstream)
├── plugins/               # Eobart's plugins
│   ├── pdf-answers-plugin/
│   ├── pdf-teacher-plugin/
│   └── sk-keyboard-plugin/
├── locales/ru/            # Russian dictionary and localization docs
├── README.md              # Russian README (primary)
├── README_EN.md           # this file
├── README_UPSTREAM.md     # original PawWork README
├── AUTHORS.md             # authors and contributors
└── NOTICE                 # notices and licenses
```

## Author

**Eobart (Sergej)** — author of this Russian & European edition and its plugins:

- Russian localization of the PawWork interface;
- **PDF Answers** plugin for PDF workbooks;
- **PDF Teacher** plugin for teacher review;
- **Slovak Keyboard** plugin;
- solving his own document tasks and sharing them publicly.

GitHub: [@Eobart96](https://github.com/Eobart96)

Based on the work of the [PawWork](https://github.com/Astro-Han/pawwork) authors and contributors. Thank you for open source.

## Status

Early-stage fork. Ready-made installers for this edition are not published yet; source code, plugins and the localization dictionary are available. Features and wording may change.

## License

Licensed under the [Apache License 2.0](LICENSE). Third-party notices are in [NOTICE](NOTICE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
