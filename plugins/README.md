# Плагины PawWork by Eobart

Здесь лежат авторские плагины для PawWork / DeepSeek Harness. Каждый плагин — отдельный локальный bundle с собственным `package.json`, README и локалями.

| Плагин | Описание |
|---|---|
| `pdf-answers-plugin` | **PDF-ответы** — работа с PDF в правой боковой панели: отметки, ответы, рисунки, вложенное аудио, инструмент `pdf_answers` для агента. |
| `pdf-teacher-plugin` | **Проверка PDF** — учительский слой: проверка заполненных PDF-тетрадей, вердикты, сборка `*.checked.pdf`, инструмент `pdf_teacher`. Работает поверх `pdf-answers-plugin`. |
| `sk-keyboard-plugin` | **Словацкая клавиатура** — ввод букв с диакритикой через `Alt` + буква с циклическим перебором вариантов. Зависимостей не требует. |

## Установка

1. Установите зависимости (для PDF-плагинов):

   ```powershell
   cd pdf-answers-plugin
   pnpm install --config.node-linker=hoisted
   cd ..\pdf-teacher-plugin
   pnpm install --config.node-linker=hoisted
   ```

2. В PawWork откройте **Плагины → Добавить плагин → локальный каталог**.
3. Укажите **абсолютный путь** к папке нужного плагина, например:

   ```text
   E:\Sync\PawWork\plugins\pdf-answers-plugin
   ```

4. Включите плагин в списке установленных.

Подробное описание каждого плагина — в его `README.md`.
