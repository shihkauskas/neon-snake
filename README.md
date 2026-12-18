### Demo stand GitOps

🚀 **[Live demo →](https://shihkauskas.github.io/neon-snake/)**

[![CI](https://github.com/shihkauskas/neon-snake/actions/workflows/deploy.yml/badge.svg)](https://github.com/shihkauskas/neon-snake/actions/workflows/deploy.yml)
[![Coverage](https://img.shields.io/endpoint?url=https://shihkauskas.github.io/neon-snake/badges/coverage.json)](https://github.com/shihkauskas/neon-snake/actions)

![Node](https://img.shields.io/badge/node-20.x-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/react-18.3.1-61dafb?logo=react&logoColor=white)
![ReactDOM](https://img.shields.io/badge/react--dom-18.3.1-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/vite-5.4.21-646cff?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/typescript-5.9.3-3178c6?logo=typescript&logoColor=white)
![Vitest](https://img.shields.io/badge/vitest-2.1.9-6e9f18?logo=vitest&logoColor=white)
![jsdom](https://img.shields.io/badge/jsdom-25.0.1-gray?logo=javascript&logoColor=white)

![Neon Snake](img/page.png)

## Pipeline

CI/CD построен на GitHub Actions (`.github/workflows/deploy.yml`) и состоит из трёх последовательных стадий:

| Stage | Что делает |
|---|---|
| **test** | `npm ci` → `npm run lint` → `npm run test:coverage`. Генерирует `badges/coverage.json` на основе `coverage-summary.json` и передаёт его в следующую стадию через артефакт `coverage-badge`. |
| **build** | `npm ci` → `npm run build`. Забирает артефакт с бейджем и кладёт его в `dist/badges/`, затем упаковывает `app/dist` в Pages-артефакт (`github-pages`). |
| **deploy** | Публикует артефакт в GitHub Pages через `actions/deploy-pages@v5`. Выполняется только на `main` при `push` (PR-ы до деплоя не доходят). Есть одна повторная попытка на случай задержки индексации артефакта. |

**Триггеры:** `push` в `main`, `pull_request`, ручной запуск (`workflow_dispatch`).

Пайплайн не запускается, если в пуше или PR изменены **только** файлы, не влияющие на приложение: `README.md`, `img/**`, `LICENSE`. Это настроено через `paths-ignore` в `.github/workflows/deploy.yml` — правки документации и скриншотов не гоняют тесты и не передеплоивают Pages. Если вместе с README изменён код в `app/` — пайплайн отработает полностью. Ручной запуск (`workflow_dispatch`) доступен всегда, независимо от того, какие файлы менялись.

**Как устроено покрытие:** Vitest (`v8`) пишет `json-summary` в `coverage/coverage-summary.json`. Шаг пайплайна превращает его в `badges/coverage.json` — статический JSON, который `shields.io/endpoint` читает прямо с Pages. Никаких внешних сервисов и токенов. Порог покрытия — 90% по всем метрикам (`lines`, `functions`, `branches`, `statements`), зашит в `vitest.config.ts`.

**Публикация:** статика уезжает в бесплатный домен GitHub Pages — https://shihkauskas.github.io/neon-snake/. Vite собирается с `base: '/neon-snake/'` в CI, чтобы ассеты корректно находились из подпапки.