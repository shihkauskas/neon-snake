### Demo stand DevOps

🚀 **[Live demo (main) →](https://shihkauskas.github.io/neon-snake/)**
🧪 **[Dev stand (develop) →](https://shihkauskas.github.io/neon-snake/dev/)**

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

## Архитектура ветвления и стендов

Проект использует две долгоживущие ветки и один общий GitHub Actions workflow (`.github/workflows/deploy.yml`), который объединяет CI, публикацию на GitHub Pages и релизы Docker-образов.

| Ветка | URL | Назначение |
|---|---|---|
| `main` | https://shihkauskas.github.io/neon-snake/ | Продакшен. Обновляется после проверки изменений на dev-стенде. |
| `develop` | https://shihkauskas.github.io/neon-snake/dev/ | Dev-стенд. Каждый пуш автоматически деплоится в подпапку `/dev/`. |

Оба стенда раздаются из одной ветки `gh-pages`:
- корень ветки — продакшен (`main`);
- подпапка `/dev/` — dev-стенд (`develop`).

Для независимости стендов используется `keep_files: true` в `peaceiris/actions-gh-pages` — деплой одной ветки не затирает файлы другой.

## CI/CD пайплайн

Workflow `.github/workflows/deploy.yml` разделён на основную цепочку и отдельную стадию релиза по тегам.

### Основная цепочка (`test → build → deploy → smoke`)

| Stage | Что делает |
|---|---|
| **test** | `npm ci` → `npm run lint` → `npm run test:coverage`. Из `coverage/coverage-summary.json` собирает `badges/coverage.json` и передаёт его дальше артефактом `coverage-badge`. |
| **build** | `npm ci` → `npm run build`. Подставляет `VITE_BASE_PATH` в зависимости от ветки (`/neon-snake/` для `main`, `/neon-snake/dev/` для `develop`), кладёт бейдж в `dist/badges/` и загружает `dist` артефактом. |
| **deploy** | Через `peaceiris/actions-gh-pages@v4` пушит `dist` в ветку `gh-pages`. Для `main` — в корень, для `develop` — в `destination_dir: dev`. Используется `keep_files: true`. |
| **smoke** | Проверяет, что задеплоенная страница отдаёт HTTP 200 и содержит `<title>Neon Snake</title>`, а `badges/coverage.json` — валидный JSON с полями `message` и `color`. До 5 попыток с интервалом 5 секунд на случай задержки индексации Pages. |

![Neon Snake](img/pipeline.png)

### Релиз по тегам (`release`)

Стадия `release` запускается отдельно — только при пуше тега `v*.*.*`, без деплоя на Pages и смоука:

1. Сборка Docker-образа из `Docker/Dockerfile`.
2. Публикация в **GitHub Container Registry**: `ghcr.io/shihkauskas/neon-snake` с тегами `X.Y.Z`, `X.Y` и `latest`.
3. Автоматическое создание **GitHub Release** (`softprops/action-gh-release@v2`) с генерацией описания изменений (`generate_release_notes: true`) и ссылкой на Docker-образ.

![Neon Snake](img/release.png)

### Триггеры и фильтры

- **`push` в `main` / `develop`** — полный цикл: `test → build → deploy → smoke`.
- **`push` тега `v*.*.*`** — `test → build → release`; `deploy` и `smoke` пропускаются.
- **`pull_request`** — только `test` и `build`, без деплоя.
- **`workflow_dispatch`** — ручной запуск доступен всегда.

Через `paths-ignore` исключены пуши и PR, затрагивающие только `README.md`, `img/**` и `LICENSE`: документация и скриншоты не запускают тесты и не передеплоивают Pages. Если вместе с ними изменён код в `app/`, пайплайн выполняется полностью.

### GitHub Pages

Стенды раздаются из ветки `gh-pages`:

- **Settings → Pages → Source**: `Deploy from a branch` → `gh-pages` → `/ (root)`.

Первоначально деплой строился на `actions/upload-pages-artifact` + `actions/deploy-pages`. От этой схемы отказались в пользу `peaceiris/actions-gh-pages`, потому что `deploy-pages` не позволяет писать в подпапку из разных веток без пересборки обоих сайтов на каждый пуш. Переезд на `gh-pages` позволил:

- два независимых стенда на одном домене;
- деплой `develop` без пересборки `main`;
- работу через стандартный `GITHUB_TOKEN` и `permissions: contents: write` на уровне job'а.

Базовый путь для Vite задаётся переменной `VITE_BASE_PATH` и читается в `app/vite.config.ts`.

### Покрытие тестами

- Vitest (`v8`) пишет `coverage/coverage-summary.json`.
- Шаг пайплайна преобразует его в статический `badges/coverage.json` (поля `message` и `color` по шкале от `red` до `brightgreen`).
- Бейдж в README и на странице читается через `shields.io/endpoint` с GitHub Pages — без внешних сервисов и токенов.
- Пороги в `vitest.config.ts`: 90% по `lines`, `functions`, `branches`, `statements`. Невыполнение порога валит стадию `test`.

![Neon Snake](img/test.png)

### Контейнеризация
В каталоге `Docker/` лежат:

- `Dockerfile` — multi-stage сборка `node:20-alpine` → `nginx:alpine`;
- `nginx.conf` — конфиг раздачи статики.

Образ используется локально и публикуется в GHCR при релизе по тегу.

### Выполненная работа (DevOps-миграция)

- **Перенос из GitOps-стенда в GitHub.** Изначально приложение тестировалось и собиралось в GitLab CI, манифесты менялись Kustomize, деплой в кластер шёл через ArgoCD по вебхукам. Для проекта переработан весь цикл под GitHub Actions + GitHub Pages + GitHub Container Registry.
- **Единый workflow в GitHub Actions.** Реализованы независимые стадии `test → build → deploy → smoke` и отдельная стадия `release` для тегов.
- **Два окружения из одной ветки `gh-pages`.** Настроены `main` → корень и `develop` → `/dev/`, разные `VITE_BASE_PATH`, сохранение файлов через `keep_files`.
- **Smoke-тесты после деплоя.** Автоматическая проверка доступности Pages, наличия HTML-маркера и валидности JSON бейджа покрытия с ретраями.
- **Покрытие и бейдж без внешних SaaS.** Генерация статического JSON на этапе CI, отдача с Pages, рендер через shields.io.
- **Автоматические релизы и пакеты.** Сборка multi-stage Docker-образа, публикация в GHCR с semver-тегами и `latest`, автосоздание GitHub Release по тегу `v*.*.*`.
- **Оптимизация триггеров.** `paths-ignore` для документации, скриншотов и лицензии.
- **Обновление версий Actions.** Экшены переведены на версии с поддержкой Node.js 24.