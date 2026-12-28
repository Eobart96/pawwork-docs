# Русская локализация PawWork

`ru-locale-map.json` — словарь машинного перевода интерфейса PawWork на русский язык (около 2500 строк: английский оригинал → русский перевод).

Важно: файлы `locales\en-US.pak` и `locales\zh-CN.pak` в установленном Electron-приложении — это системные языковые пакеты Chromium/Electron, а не строки интерфейса PawWork. Интерфейс PawWork локализуется через JS-словари внутри `resources`.

## Как перевод применяется в установленной сборке PawWork

- `resources\app\node_modules\@deepseek-ai\dsh-client-locale\lib\client.js` — добавлен язык `ru` («Русский»), встроена копия словаря и автоподстановка переводов.
- `resources\app\out\main\index.js` — русские меню и системные окна Electron.
- `resources\dsh\product\lib\client.js` — тексты продукта PawWork.
- `resources\dsh\automations\lib\client.js` — автоматизации, русские даты и дни недели.
- `resources\dsh\updater\lib\client.js` — окно обновлений.
- `resources\dsh\mcp-oauth\lib\client.js` — интеграции MCP/OAuth.

## Как проверить

Запустить PawWork: **Настройки → Основные → Язык → Русский**.

## Статус в исходниках форка

В этом репозитории хранится словарь и описание локализации. Полноценная интеграция в сборочный пайплайн PawWork — следующий шаг. Обновление установленного PawWork может перезаписать изменённые файлы в `resources`, поэтому словарь стоит сохранить для повторного накатывания.
