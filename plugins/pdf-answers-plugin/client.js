window.__ModuleLoader__.load({
  id: '@local/pawwork-pdf-answers',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useMemo, useRef, useState } = React;

    const NS = 'pdfAnswers';
    const PREVIEW_ID = '@local/pawwork-pdf-answers/pdf';
    const OPEN_TYPE_ID = '@local/pawwork-pdf-answers/open';
    const OPEN_KIND = 'pdf-answers-open';
    const GUIDE_KIND = 'guide';
    const API_PREFIX = '/pdf-answers';
    const PDFJS_ASSET_PATH = '/pdf-answers/assets/pdfjs/';
    const FILE_ADDRESS_PREFIX = 'dsh-resource://file/session/';
    const EMPTY_MARKS = [];
    const EMPTY_STROKES = [];
    const EMPTY_TRACKS = [];
    const INK_COLOR = '#0d4099';
    const INK_WIDTH = 2.5;
    const MAX_STROKE_POINTS = 8000;
    const ZOOM_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
    const READING_POSITION_STORAGE_PREFIX = 'pawwork.pdf-answers.reading.v1:';
    const HIDE_MARKS_STORAGE_KEY = 'pawwork.pdf-answers.hideMarks.v1';
    const CREATE_MARK_SHORTCUT_STORAGE_KEY = 'pawwork.pdf-answers.createMarkShortcut.v1';
    const DEFAULT_CREATE_MARK_SHORTCUT = {
      code: 'KeyM',
      key: 'm',
      ctrl: false,
      alt: false,
      shift: false,
      meta: false,
    };
    const SHORTCUT_MODIFIER_KEYS = new Set([
      'Alt', 'AltGraph', 'Shift', 'Control', 'Meta', 'CapsLock', 'OS', 'Super', 'Hyper', 'Fn', 'FnLock',
    ]);
    const PDF_CACHE_LIMIT = 2;
    const pdfDocumentCache = new Map();

    const en = {
      viewerTitle: 'PDF Answers',
      loadingPdf: 'Loading PDF…',
      loadFailed: 'Cannot display PDF: {message}',
      retry: 'Retry',
      addMark: 'Mark',
      cancelPlacement: 'Cancel',
      placingHint: 'Click a spot on the page where the answer should go.',
      applyAll: 'Insert into PDF',
      applying: 'Inserting…',
      save: 'Save',
      saving: 'Saving…',
      remove: 'Delete',
      close: 'Close',
      noteLabel: 'Task for the AI',
      notePlaceholder: 'e.g. Exercise 3: answer the question in English',
      answerLabel: 'Answer (written by you or the AI)',
      answerPlaceholder: 'Leave empty and ask the AI to fill it in',
      widthLabel: 'Width, pt',
      fontLabel: 'Font size, pt',
      markPin: 'Mark {n}',
      markOnPage: 'page {page}',
      statusApplied: 'Inserted into PDF',
      statusReady: 'Saved — not inserted yet',
      statusPending: 'Waiting for an answer',
      noMarks: 'No marks yet. Press “Mark”, click a spot on the page, and describe the task for the AI.',
      saved: 'Saved',
      error: 'Error: {message}',
      zoomLabel: 'Zoom',
      zoomFit: 'Fit width',
      pageLabel: 'Page {page}',
      waitingPdf: 'Waiting for the PDF file…',
      loadingPage: 'Loading page…',
      renderFailed: 'Page rendering failed: {message}',
      openTabTitle: 'Open PDF',
      openGuideTitle: 'Open PDF',
      openGuideDescription: 'Choose a PDF file anywhere on this computer',
      openPageTitle: 'Open a PDF',
      openPageDescription: 'Choose a PDF file on this computer. It opens in this panel and is edited right where it is.',
      choosePdf: 'Choose PDF file',
      openPathPlaceholder: 'or paste the full path to a PDF…',
      openPathButton: 'Open by path',
      backToGuide: 'Back',
      openNoPath: 'The file path is empty.',
      openNoHostPath: 'Could not read the path of the selected file. Paste its full path below instead.',
      openUnavailable: 'Opening files is unavailable in this window.',
      commentLabel: 'Text to insert into the PDF',
      commentPlaceholder: 'Write the text to insert into the PDF…',
      moreFields: 'Task for AI and size',
      rollbackPdf: 'Roll back PDF',
      rollbackPdfTitle: 'Restore the original PDF from the backup and remove every mark and drawing',
      rollbackPdfConfirm: 'Roll back the document? All marks and drawings will be removed and the PDF returns to its state without answers.',
      rollbackYes: 'Roll back',
      rollbackNo: 'Cancel',
      rollbackWorking: 'Rolling back…',
      rollbackMark: 'Roll back mark',
      rollbackMarkConfirm: 'Roll back the mark? Its text will be lost.',
      audioPlayer: 'Audio player',
      audioPlay: 'Play audio',
      audioPause: 'Pause',
      audioPrev: 'Previous audio',
      audioNext: 'Next audio',
      audioSeek: 'Audio position',
      audioLoading: 'Loading audio…',
      audioError: 'Cannot play audio: {message}',
      hideMarks: 'Hide marks',
      showMarks: 'Show marks',
      hideMarksTitle: 'Hide the numbered pins on the page',
      showMarksTitle: 'Show the numbered pins on the page',
      markShortcutTitle: 'Shortcut for a new mark',
      shortcutAssignedTitle: 'New mark shortcut: {shortcut}. Click to change.',
      shortcutUnassignedTitle: 'Assign a shortcut for new marks',
      shortcutCurrent: 'Current shortcut',
      shortcutNone: 'Not assigned',
      shortcutChange: 'Change',
      shortcutPrompt: 'Press a key combination…',
      shortcutHint: 'The shortcut works while the PDF is open and the cursor is outside a text field.',
      shortcutCancel: 'Cancel',
      shortcutClear: 'Remove shortcut',
      draw: 'Draw',
      drawDone: 'Done',
      drawHint: 'Draw on the page with your mouse or stylus.',
      undoStroke: 'Undo stroke',
    };

    const ru = {
      viewerTitle: 'PDF-ответы',
      loadingPdf: 'Загрузка PDF…',
      loadFailed: 'Не удалось открыть PDF: {message}',
      retry: 'Повторить',
      addMark: 'Отметка',
      cancelPlacement: 'Отмена',
      placingHint: 'Кликните по месту на странице, куда нужно вставить ответ.',
      applyAll: 'Вшить в PDF',
      applying: 'Вшиваю…',
      save: 'Сохранить',
      saving: 'Сохраняю…',
      remove: 'Удалить',
      close: 'Закрыть',
      noteLabel: 'Задание для ИИ',
      notePlaceholder: 'Например: Упр. 3 — ответьте на вопрос по-английски',
      answerLabel: 'Ответ (ваш или сгенерированный ИИ)',
      answerPlaceholder: 'Оставьте пустым и попросите ИИ заполнить',
      widthLabel: 'Ширина, пт',
      fontLabel: 'Размер шрифта, пт',
      markPin: 'Отметка {n}',
      markOnPage: 'стр. {page}',
      statusApplied: 'Вшито в PDF',
      statusReady: 'Сохранено — ещё не вшито',
      statusPending: 'Ждёт ответа',
      noMarks: 'Отметок пока нет. Нажмите «Отметка», кликните по месту на странице и опишите задание для ИИ.',
      saved: 'Сохранено',
      error: 'Ошибка: {message}',
      zoomLabel: 'Масштаб',
      zoomFit: 'По ширине',
      pageLabel: 'Страница {page}',
      waitingPdf: 'Ожидание файла PDF…',
      loadingPage: 'Загрузка страницы…',
      renderFailed: 'Не удалось отрисовать страницу: {message}',
      openTabTitle: 'Открыть PDF',
      openGuideTitle: 'Открыть PDF',
      openGuideDescription: 'Выбрать PDF-файл в любом месте компьютера',
      openPageTitle: 'Открыть PDF',
      openPageDescription: 'Выберите PDF-файл на компьютере. Он откроется в этой панели, и его можно будет редактировать прямо на месте.',
      choosePdf: 'Выбрать PDF-файл',
      openPathPlaceholder: 'или вставьте полный путь к PDF…',
      openPathButton: 'Открыть по пути',
      backToGuide: 'Назад',
      openNoPath: 'Путь к файлу не указан.',
      openNoHostPath: 'Не удалось определить путь выбранного файла. Вставьте его полный путь ниже.',
      openUnavailable: 'Открытие файлов недоступно в этом окне.',
      commentLabel: 'Текст для вставки в PDF',
      commentPlaceholder: 'Напишите текст для вставки в PDF…',
      moreFields: 'Задание для ИИ и размеры',
      rollbackPdf: 'Откатить PDF',
      rollbackPdfTitle: 'Вернуть исходный PDF из бэкапа и удалить все отметки и рисунки',
      rollbackPdfConfirm: 'Откатить документ? Все отметки и рисунки будут удалены, а PDF вернётся к состоянию без ответов.',
      rollbackYes: 'Откатить',
      rollbackNo: 'Отмена',
      rollbackWorking: 'Откатываю…',
      rollbackMark: 'Откатить отметку',
      rollbackMarkConfirm: 'Откатить отметку? Её текст будет потерян.',
      audioPlayer: 'Аудиоплеер',
      audioPlay: 'Слушать аудио',
      audioPause: 'Пауза',
      audioPrev: 'Предыдущее аудио',
      audioNext: 'Следующее аудио',
      audioSeek: 'Позиция аудио',
      audioLoading: 'Загрузка аудио…',
      audioError: 'Не удалось воспроизвести аудио: {message}',
      hideMarks: 'Скрыть метки',
      showMarks: 'Показать метки',
      hideMarksTitle: 'Скрыть номера отметок на странице',
      showMarksTitle: 'Показать номера отметок на странице',
      markShortcutTitle: 'Клавиша для новой отметки',
      shortcutAssignedTitle: 'Клавиша для отметки: {shortcut}. Нажмите, чтобы изменить.',
      shortcutUnassignedTitle: 'Назначить клавишу для новой отметки',
      shortcutCurrent: 'Текущая клавиша',
      shortcutNone: 'Не назначена',
      shortcutChange: 'Изменить',
      shortcutPrompt: 'Нажмите сочетание клавиш…',
      shortcutHint: 'Клавиша работает, пока открыт PDF и курсор не находится в поле ввода.',
      shortcutCancel: 'Отмена',
      shortcutClear: 'Убрать клавишу',
      draw: 'Рисовать',
      drawDone: 'Готово',
      drawHint: 'Проведите по странице мышью или стилусом.',
      undoStroke: 'Отменить штрих',
    };

    const CSS = `
.pwa-root{position:relative;box-sizing:border-box;width:100%;min-height:100%;display:flex;flex-direction:column;background:var(--dsw-alias-bg-document-preview,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family,system-ui,-apple-system,"Segoe UI",sans-serif);font-size:12px;line-height:1.4}
.pwa-toolbar{position:sticky;top:0;z-index:10;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 12px;background:var(--dsw-alias-bg-base);border-bottom:0.5px solid var(--dsw-alias-border-l1);box-shadow:0 1px 0 rgba(0,0,0,.04)}
.pwa-toolbar-main{flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}
.pwa-toolbar-spacer{flex:1 1 auto;min-width:8px}
.pwa-toolbar-divider{width:0.5px;height:20px;flex:none;margin:0 2px;background:var(--dsw-alias-border-l2)}
.pwa-btn{box-sizing:border-box;height:30px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 11px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap;transition:background-color .12s ease,border-color .12s ease,color .12s ease}
.pwa-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-brand-primary)}
.pwa-btn:disabled{opacity:.45;cursor:default}
.pwa-btn[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2)}
.pwa-primary{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}
.pwa-primary svg{color:var(--dsw-alias-brand-primary)}
.pwa-mark-wrap{position:relative;display:inline-flex;align-items:stretch}
.pwa-mark-split{display:inline-flex;align-items:stretch;height:30px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.pwa-mark-split[data-placing="true"]{border-color:var(--dsw-alias-brand-primary)}
.pwa-mark-btn{box-sizing:border-box;height:100%;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 10px 0 9px;border:0;border-radius:0;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;white-space:nowrap;cursor:pointer}
.pwa-mark-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.pwa-mark-btn:disabled{opacity:.45;cursor:default}
.pwa-mark-btn svg{flex:none;color:var(--dsw-alias-brand-primary)}
.pwa-mark-split[data-placing="true"] .pwa-mark-btn{background:var(--dsw-alias-bg-layer-2)}
.pwa-keycap-btn{box-sizing:border-box;height:100%;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:0 8px;border:0;border-left:0.5px solid var(--dsw-alias-border-l2);border-radius:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;line-height:1;cursor:pointer}
.pwa-keycap-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pwa-icon-btn{box-sizing:border-box;width:30px;height:30px;flex:none;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0.5px solid transparent;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color .12s ease,border-color .12s ease,color .12s ease}
.pwa-icon-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.pwa-icon-btn:disabled{opacity:.4;cursor:default}
.pwa-icon-btn[aria-pressed="true"]{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-brand-primary)}
.pwa-icon-btn[data-danger="true"]:hover:not(:disabled){border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.pwa-kbd{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:18px;height:18px;padding:0 5px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:5px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:10px;font-weight:600;line-height:1;white-space:nowrap}
.pwa-select{box-sizing:border-box;height:30px;padding:0 8px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.pwa-select:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.pwa-mark-split:focus-within{border-color:var(--dsw-alias-brand-primary)}
.pwa-mark-btn:focus-visible,.pwa-keycap-btn:focus-visible,.pwa-btn:focus-visible,.pwa-icon-btn:focus-visible,.pwa-select:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.pwa-mark-btn:focus-visible,.pwa-keycap-btn:focus-visible{outline-offset:-2px}
.pwa-hint{flex-basis:100%;margin:0;padding:0 2px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.4;white-space:normal}
.pwa-error{flex-basis:100%;box-sizing:border-box;margin:0;padding:7px 10px;border:0.5px solid var(--dsw-alias-state-error-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.4;white-space:pre-wrap;word-break:break-word}
.pwa-ink-layer{position:absolute;inset:0;z-index:1;box-sizing:border-box;pointer-events:none;user-select:none;-webkit-user-select:none}
.pwa-ink-layer[data-drawing="true"]{z-index:5;pointer-events:auto;cursor:crosshair;touch-action:none}
.pwa-ink-layer svg{display:block;width:100%;height:100%;pointer-events:none;overflow:visible}
.pwa-drawbar{flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px;box-sizing:border-box;padding:7px 10px;border:0.5px solid var(--dsw-alias-border-l2);border-left:2px solid var(--dsw-alias-brand-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.4}
.pwa-drawbar-info{flex:1 1 180px;display:flex;align-items:center;gap:8px;min-width:0}
.pwa-drawbar-info svg{flex:none;color:var(--dsw-alias-brand-primary)}
.pwa-drawbar .pwa-btn{height:26px;padding:0 9px;font-size:11px}
.pwa-prompt{flex-basis:100%;display:flex;align-items:center;gap:8px;box-sizing:border-box;padding:7px 10px;border:0.5px solid var(--dsw-alias-border-l2);border-left:2px solid var(--dsw-alias-brand-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.4;white-space:normal}
.pwa-prompt svg{flex:none;color:var(--dsw-alias-brand-primary)}
.pwa-pages{display:flex;flex-direction:column;align-items:center;gap:12px;padding:12px;min-width:0}
.pwa-page{position:relative;isolation:isolate;flex:none;line-height:0;background:#fff;border:0.5px solid var(--dsw-alias-border-l1);box-shadow:0 1px 3px rgba(0,0,0,.14)}
.pwa-page[data-placing="true"]{cursor:crosshair}
.pwa-canvas{display:block}
.pwa-page-error{position:absolute;left:8px;top:8px;right:8px;z-index:3;padding:6px 8px;border:0.5px solid var(--dsw-alias-state-error-primary);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.4;white-space:normal}
.pwa-pin{position:absolute;z-index:2;box-sizing:border-box;width:22px;height:22px;margin:-11px 0 0 -11px;padding:0;display:flex;align-items:center;justify-content:center;border:2px solid var(--dsw-alias-state-idle-primary);border-radius:50%;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font:600 11px/1 var(--dsw-font-family,system-ui,sans-serif);cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.25)}
.pwa-pin[data-state="ready"]{border-color:var(--dsw-alias-brand-primary)}
.pwa-pin[data-state="applied"]{border-color:var(--dsw-alias-state-success-primary)}
.pwa-pin[data-selected="true"]{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pwa-empty{padding:32px 16px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px;white-space:normal}
.pwa-editor{position:sticky;bottom:0;z-index:7;display:flex;flex-direction:column;gap:8px;padding:10px;background:var(--dsw-alias-bg-base);border-top:0.5px solid var(--dsw-alias-border-l2);box-shadow:0 -2px 8px rgba(0,0,0,.08)}
.pwa-editor-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pwa-editor-title{font-weight:600;font-size:12px}
.pwa-status{font-size:11px;color:var(--dsw-alias-label-secondary)}
.pwa-field{display:flex;flex-direction:column;gap:4px;min-width:0}
.pwa-label{font-size:11px;color:var(--dsw-alias-label-secondary)}
.pwa-textarea,.pwa-input{box-sizing:border-box;width:100%;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;padding:6px 8px;resize:vertical}
.pwa-textarea{min-height:40px}
.pwa-row{display:flex;gap:8px}
.pwa-row .pwa-field{flex:1 1 0}
.pwa-actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.pwa-confirm{flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px;box-sizing:border-box;padding:9px 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.pwa-confirm-text{flex:1 1 220px;margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.45}
.pwa-btn-danger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.pwa-btn-danger:hover:not(:disabled){border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.pwa-composer{position:absolute;z-index:8;box-sizing:border-box;display:flex;flex-direction:column;gap:6px;padding:10px 10px 8px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:16px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 8px 24px rgba(0,0,0,.32);font-family:var(--dsw-font-family,system-ui,-apple-system,"Segoe UI",sans-serif);font-size:12px;line-height:1.4;text-align:left;cursor:default;white-space:normal}
.pwa-composer:focus-within{border-color:var(--dsw-alias-brand-primary)}
.pwa-composer-head{display:flex;align-items:center;gap:8px;min-width:0}
.pwa-composer-meta{flex:1 1 auto;min-width:0;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pwa-composer-close,.pwa-composer-tool,.pwa-composer-send{box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0.5px solid transparent;border-radius:50%;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.pwa-composer-close{width:22px;height:22px}
.pwa-composer-close:hover:not(:disabled),.pwa-composer-tool:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pwa-composer-input{box-sizing:border-box;width:100%;min-height:38px;max-height:120px;padding:2px;border:0;outline:none;resize:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.45}
.pwa-composer-input::placeholder{color:var(--dsw-alias-label-secondary)}
.pwa-composer-foot{display:flex;align-items:center;gap:6px}
.pwa-composer-spacer{flex:1 1 auto}
.pwa-composer-tool{width:26px;height:26px;border-radius:8px}
.pwa-composer-tool[aria-pressed="true"]{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pwa-composer-send{width:28px;height:28px;border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.pwa-composer-send[data-ready="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}
.pwa-composer-send:hover:not(:disabled){border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}
.pwa-composer-send:disabled,.pwa-composer-tool:disabled,.pwa-composer-close:disabled{opacity:.45;cursor:default}
.pwa-composer-more{display:flex;flex-direction:column;gap:8px;padding-top:8px;border-top:0.5px solid var(--dsw-alias-border-l1)}
.pwa-composer-rollback{display:inline-flex;align-items:center;gap:4px;height:26px;flex:none;padding:0 5px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-state-error-primary);font:inherit;font-size:11px;line-height:1;white-space:nowrap;cursor:pointer}
.pwa-composer-rollback svg{flex:none}
.pwa-composer-rollback:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.pwa-composer-rollback:disabled{opacity:.45;cursor:default}
.pwa-composer-confirm{display:flex;flex-direction:column;gap:8px;padding:8px;border:0.5px solid var(--dsw-alias-state-error-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.pwa-composer-confirm-text{margin:0;color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.4;white-space:normal}
.pwa-composer-confirm-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px}
.pwa-composer-confirm-actions .pwa-btn{height:26px;padding:0 9px;font-size:11px}
.pwa-composer-confirm-actions .pwa-btn-danger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.pwa-audio-hotspot{position:absolute;z-index:1;box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-width:22px;min-height:22px;padding:0;border:1.5px solid var(--dsw-alias-brand-primary);border-radius:999px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);line-height:1;cursor:pointer;opacity:.92;box-shadow:0 1px 3px rgba(0,0,0,.25)}
.pwa-audio-hotspot:hover{opacity:1;background:var(--dsw-alias-bg-layer-2)}
.pwa-audio-hotspot[data-playing="true"]{border-color:var(--dsw-alias-state-success-primary)}
.pwa-audio-player{position:sticky;bottom:0;z-index:9;display:flex;align-items:center;gap:6px;padding:8px 10px;background:var(--dsw-alias-bg-base);border-top:0.5px solid var(--dsw-alias-border-l2);box-shadow:0 -2px 8px rgba(0,0,0,.18)}
.pwa-audio-btn{flex:none;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0.5px solid transparent;border-radius:50%;background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer}
.pwa-audio-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.pwa-audio-btn:disabled{opacity:.45;cursor:default}
.pwa-audio-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}
.pwa-audio-title{font-size:12px;font-weight:600;line-height:1.3;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pwa-audio-progress{display:flex;align-items:center;gap:6px;font-size:10px;line-height:1.2;color:var(--dsw-alias-label-secondary)}
.pwa-audio-range{flex:1 1 auto;min-width:40px;height:14px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.pwa-audio-range:disabled{cursor:default}
.pwa-audio-time{flex:none;min-width:30px;text-align:center;font-variant-numeric:tabular-nums}
.pwa-audio-error{font-size:11px;line-height:1.35;color:var(--dsw-alias-state-error-primary);word-break:break-word;white-space:normal}
.pwa-shortcut-pop{position:absolute;z-index:30;top:calc(100% + 8px);left:0;box-sizing:border-box;width:300px;max-width:calc(100vw - 48px);padding:12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 12px 32px rgba(0,0,0,.32);display:flex;flex-direction:column;gap:10px;text-align:left;white-space:normal;font-size:12px;line-height:1.4;cursor:default}
.pwa-shortcut-pop[data-capturing="true"]{border-color:var(--dsw-alias-brand-primary)}
.pwa-shortcut-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:24px}
.pwa-shortcut-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.pwa-shortcut-close{width:24px;height:24px;flex:none;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.pwa-shortcut-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pwa-shortcut-current{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-height:22px;color:var(--dsw-alias-label-secondary)}
.pwa-shortcut-current-label{font-size:11px}
.pwa-shortcut-current .pwa-kbd{height:22px;min-width:22px;padding:0 7px;font-size:11px}
.pwa-shortcut-none{color:var(--dsw-alias-label-secondary);font-size:12px}
.pwa-shortcut-prompt{display:flex;align-items:center;gap:8px;min-height:22px;color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600}
.pwa-shortcut-prompt::before{content:"";width:7px;height:7px;flex:none;border-radius:50%;background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px var(--dsw-alias-bg-layer-2)}
.pwa-shortcut-hint{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.45;white-space:normal}
.pwa-shortcut-actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.pwa-shortcut-actions .pwa-btn{height:28px;padding:0 10px;font-size:11px}
`;

    const OPEN_CSS = `
.pwa-open{box-sizing:border-box;display:flex;min-height:100%;height:100%;align-items:center;justify-content:center;padding:24px;text-align:center;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font-family:var(--dsw-font-family,system-ui,-apple-system,"Segoe UI",sans-serif)}
.pwa-open-card{display:flex;flex-direction:column;align-items:center;gap:12px;width:100%;max-width:360px}
.pwa-open-title{font-size:15px;font-weight:600;line-height:1.3}
.pwa-open-desc{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.pwa-open-pick{box-sizing:border-box;height:34px;display:inline-flex;align-items:center;justify-content:center;padding:0 18px;border:0.5px solid var(--dsw-alias-brand-primary);border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer}
.pwa-open-pick:hover{background:var(--dsw-alias-bg-layer-1)}
.pwa-open-path-row{display:flex;align-items:center;gap:6px;width:100%;margin-top:4px}
.pwa-open-path{flex:1 1 auto;min-width:0;box-sizing:border-box;height:30px;padding:0 8px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px}
.pwa-open-path-btn{box-sizing:border-box;height:30px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;cursor:pointer;white-space:nowrap}
.pwa-open-path-btn:disabled{opacity:.45;cursor:default}
.pwa-open-error{margin:0;font-size:12px;line-height:1.45;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap;word-break:break-word}
.pwa-open-back{margin-top:2px;padding:4px 8px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.pwa-open-back:hover{color:var(--dsw-alias-label-primary)}
`;

    let pdfjsModule;
    let pdfjsLoading;

    function assetBaseUrl() {
      return new URL(PDFJS_ASSET_PATH, window.location.href).href;
    }

    function ensurePdfjs() {
      if (pdfjsModule) return Promise.resolve(pdfjsModule);
      if (!pdfjsLoading) {
        const base = assetBaseUrl();
        pdfjsLoading = import(/* webpackIgnore: true */ `${base}build/pdf.mjs`)
          .then((module) => {
            module.GlobalWorkerOptions.workerSrc = `${base}build/pdf.worker.mjs`;
            pdfjsModule = module;
            return module;
          })
          .catch((error) => {
            pdfjsLoading = undefined;
            throw error;
          });
      }
      return pdfjsLoading;
    }

    function parseFileAddress(address) {
      if (typeof address !== 'string') return null;
      const clean = address.split('#')[0].split('?')[0];
      if (!clean.startsWith(FILE_ADDRESS_PREFIX)) return null;
      const rest = clean.slice(FILE_ADDRESS_PREFIX.length).split('/');
      if (rest.length < 2) return null;
      try {
        const sessionId = decodeURIComponent(rest[0]);
        const filePath = rest.slice(1).map(decodeURIComponent).join('/');
        if (sessionId === '' || filePath === '') return null;
        return { sessionId, path: filePath };
      } catch {
        return null;
      }
    }

    function normalizeStrokes(value) {
      if (!Array.isArray(value)) return [];
      const strokes = [];
      for (const raw of value) {
        if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || raw.id === '') continue;
        if (!Number.isInteger(raw.page) || raw.page < 1) continue;
        if (!Array.isArray(raw.points) || raw.points.length === 0) continue;
        const points = [];
        for (const point of raw.points) {
          if (!Array.isArray(point) || point.length < 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) continue;
          points.push([point[0], point[1]]);
          if (points.length >= MAX_STROKE_POINTS) break;
        }
        if (points.length === 0) continue;
        strokes.push({
          id: raw.id,
          page: raw.page,
          color: typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color) ? raw.color : INK_COLOR,
          width: Number.isFinite(raw.width) ? raw.width : INK_WIDTH,
          points,
        });
      }
      return strokes;
    }

    function newStrokeId() {
      try {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
      } catch {}
      return `ink-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }

    function inkUrl(sessionId, filePath) {
      return `${API_PREFIX}/ink?sessionId=${encodeURIComponent(sessionId)}&path=${encodeURIComponent(filePath)}`;
    }

    function normalizeMarks(value) {
      if (!Array.isArray(value)) return [];
      const marks = [];
      for (const raw of value) {
        if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || raw.id === '') continue;
        marks.push({
          id: raw.id,
          page: Number.isInteger(raw.page) && raw.page > 0 ? raw.page : 1,
          x: Number.isFinite(raw.x) ? raw.x : 0,
          y: Number.isFinite(raw.y) ? raw.y : 0,
          width: Number.isFinite(raw.width) ? raw.width : 200,
          fontSize: Number.isFinite(raw.fontSize) ? raw.fontSize : 12,
          note: typeof raw.note === 'string' ? raw.note : '',
          answer: typeof raw.answer === 'string' ? raw.answer : '',
          context: typeof raw.context === 'string' ? raw.context : '',
          applied: raw.applied === true,
        });
      }
      marks.sort((left, right) => left.page - right.page || right.y - left.y || left.x - right.x || left.id.localeCompare(right.id));
      return marks;
    }

    async function requestJson(url, options, timeoutMs = 0) {
      let timer = null;
      let requestOptions = options;
      if (timeoutMs > 0 && typeof AbortController === 'function') {
        const controller = new AbortController();
        timer = setTimeout(() => controller.abort(), timeoutMs);
        requestOptions = { ...(options || {}), signal: controller.signal };
      }
      try {
        const response = await fetch(url, requestOptions);
        let data;
        try {
          data = await response.json();
        } catch {
          data = undefined;
        }
        if (!response.ok || !data || data.ok === false) {
          throw new Error((data && data.error) || `HTTP ${response.status}`);
        }
        return data;
      } catch (error) {
        if (timer !== null && error && error.name === 'AbortError') throw new Error('Сервер не ответил вовремя.');
        throw error;
      } finally {
        if (timer !== null) clearTimeout(timer);
      }
    }

    function stateUrl(sessionId, filePath) {
      return `${API_PREFIX}/state?sessionId=${encodeURIComponent(sessionId)}&path=${encodeURIComponent(filePath)}`;
    }

    function audioMetadataUrl(sessionId, filePath) {
      return `${API_PREFIX}/audio?sessionId=${encodeURIComponent(sessionId)}&path=${encodeURIComponent(filePath)}`;
    }

    function audioStreamUrl(sessionId, filePath, fileName) {
      return `${API_PREFIX}/audio/stream?sessionId=${encodeURIComponent(sessionId)}&path=${encodeURIComponent(filePath)}&name=${encodeURIComponent(fileName)}`;
    }

    function normalizeAudioTracks(value) {
      if (!Array.isArray(value)) return [];
      const tracks = [];
      for (const raw of value) {
        if (!raw || typeof raw !== 'object') continue;
        if (typeof raw.id !== 'string' || raw.id === '' || typeof raw.file !== 'string' || raw.file === '') continue;
        if (!Number.isInteger(raw.page) || raw.page < 1) continue;
        if (!Array.isArray(raw.rect) || raw.rect.length < 4 || !raw.rect.slice(0, 4).every((number) => Number.isFinite(number))) continue;
        tracks.push({
          id: raw.id,
          page: raw.page,
          rect: raw.rect.slice(0, 4),
          title: typeof raw.title === 'string' ? raw.title : '',
          contents: typeof raw.contents === 'string' ? raw.contents : '',
          file: raw.file,
          mime: typeof raw.mime === 'string' ? raw.mime : 'audio/mpeg',
        });
      }
      return tracks;
    }

    function formatTime(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
      const total = Math.floor(seconds);
      const minutes = Math.floor(total / 60);
      const rest = total % 60;
      return `${minutes}:${String(rest).padStart(2, '0')}`;
    }

    function readHideMarksPreference() {
      try {
        return typeof window !== 'undefined' && window.localStorage.getItem(HIDE_MARKS_STORAGE_KEY) === '1';
      } catch {
        return false;
      }
    }

    function writeHideMarksPreference(hidden) {
      try {
        if (typeof window !== 'undefined') window.localStorage.setItem(HIDE_MARKS_STORAGE_KEY, hidden ? '1' : '0');
      } catch {}
    }

    function readingPositionKey(filePath) {
      return `${READING_POSITION_STORAGE_PREFIX}${String(filePath || '').replace(/\\/g, '/').toLowerCase()}`;
    }

    function readCreateMarkShortcut() {
      try {
        if (typeof window === 'undefined') return DEFAULT_CREATE_MARK_SHORTCUT;
        const raw = window.localStorage.getItem(CREATE_MARK_SHORTCUT_STORAGE_KEY);
        if (raw === null) return DEFAULT_CREATE_MARK_SHORTCUT;
        if (raw === '' || raw === 'null') return null;
        const value = JSON.parse(raw);
        if (!value || typeof value !== 'object' || typeof value.code !== 'string' || typeof value.key !== 'string') {
          return DEFAULT_CREATE_MARK_SHORTCUT;
        }
        return {
          code: value.code,
          key: value.key,
          ctrl: Boolean(value.ctrl),
          alt: Boolean(value.alt),
          shift: Boolean(value.shift),
          meta: Boolean(value.meta),
        };
      } catch {
        return DEFAULT_CREATE_MARK_SHORTCUT;
      }
    }

    function writeCreateMarkShortcut(shortcut) {
      try {
        if (typeof window === 'undefined') return;
        if (shortcut === null) window.localStorage.setItem(CREATE_MARK_SHORTCUT_STORAGE_KEY, 'null');
        else window.localStorage.setItem(CREATE_MARK_SHORTCUT_STORAGE_KEY, JSON.stringify(shortcut));
      } catch {}
    }

    function shortcutKeyLabel(shortcut) {
      const code = shortcut && shortcut.code ? shortcut.code : '';
      const letter = /^Key([A-Z])$/.exec(code);
      if (letter) return letter[1];
      const digit = /^Digit(\d)$/.exec(code);
      if (digit) return digit[1];
      const numpad = /^Numpad(.+)$/.exec(code);
      if (numpad) return `Num ${numpad[1]}`;
      if (/^F\d{1,2}$/.test(code)) return code;
      const labels = {
        Space: 'Space',
        Enter: 'Enter',
        Escape: 'Esc',
        Backspace: 'Backspace',
        Delete: 'Delete',
        Tab: 'Tab',
        ArrowUp: '↑',
        ArrowDown: '↓',
        ArrowLeft: '←',
        ArrowRight: '→',
        Home: 'Home',
        End: 'End',
        PageUp: 'PgUp',
        PageDown: 'PgDn',
        Insert: 'Insert',
        Minus: '-',
        Equal: '=',
        BracketLeft: '[',
        BracketRight: ']',
        Backslash: '\\',
        Semicolon: ';',
        Quote: "'",
        Comma: ',',
        Period: '.',
        Slash: '/',
        Backquote: '`',
      };
      if (labels[code]) return labels[code];
      const key = shortcut && typeof shortcut.key === 'string' ? shortcut.key : '';
      if (key.length === 1) return key.toUpperCase();
      return key || '?';
    }

    function formatShortcut(shortcut) {
      if (!shortcut) return '';
      const parts = [];
      if (shortcut.ctrl) parts.push('Ctrl');
      if (shortcut.alt) parts.push('Alt');
      if (shortcut.shift) parts.push('Shift');
      if (shortcut.meta) {
        const platform = typeof navigator !== 'undefined' ? String(navigator.platform || '') : '';
        parts.push(/Mac|iPhone|iPad/i.test(platform) ? '⌘' : 'Win');
      }
      parts.push(shortcutKeyLabel(shortcut));
      return parts.join('+');
    }

    function shortcutFromKeyEvent(event) {
      return {
        code: typeof event.code === 'string' ? event.code : '',
        key: typeof event.key === 'string' ? event.key : '',
        ctrl: Boolean(event.ctrlKey),
        alt: Boolean(event.altKey),
        shift: Boolean(event.shiftKey),
        meta: Boolean(event.metaKey),
      };
    }

    function shortcutMatches(event, shortcut) {
      if (!shortcut) return false;
      if (Boolean(shortcut.ctrl) !== event.ctrlKey
        || Boolean(shortcut.alt) !== event.altKey
        || Boolean(shortcut.shift) !== event.shiftKey
        || Boolean(shortcut.meta) !== event.metaKey) {
        return false;
      }
      if (shortcut.code) return event.code === shortcut.code;
      return Boolean(shortcut.key) && event.key === shortcut.key;
    }

    function isTypingTarget(target) {
      if (!target || typeof target !== 'object') return false;
      let element = target.nodeType === 1 ? target : target.parentElement;
      if (!element) return false;
      if (element.tagName === 'TEXTAREA') return true;
      if (element.tagName === 'INPUT') {
        const type = (element.getAttribute('type') || 'text').toLowerCase();
        return !['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'].includes(type);
      }
      while (element) {
        if (element.isContentEditable) return true;
        if (element.getAttribute) {
          const flag = element.getAttribute('contenteditable');
          if (flag === '' || flag === 'true' || flag === 'plaintext-only') return true;
        }
        element = element.parentElement;
      }
      return false;
    }

    function readReadingPosition(filePath) {
      if (!filePath) return null;
      try {
        const raw = window.localStorage.getItem(readingPositionKey(filePath));
        if (!raw) return null;
        const value = JSON.parse(raw);
        if (!value || !Number.isFinite(value.page) || !Number.isFinite(value.ratio)) return null;
        return {
          page: Math.max(1, Math.round(value.page)),
          ratio: Math.max(0, Math.min(1, value.ratio)),
          scrollTop: Number.isFinite(value.scrollTop) ? Math.max(0, value.scrollTop) : 0,
        };
      } catch {
        return null;
      }
    }

    function writeReadingPosition(filePath, position) {
      if (!filePath || !position) return;
      try {
        window.localStorage.setItem(readingPositionKey(filePath), JSON.stringify({
          page: Math.max(1, Math.round(position.page || 1)),
          ratio: Math.max(0, Math.min(1, Number(position.ratio) || 0)),
          scrollTop: Math.max(0, Number(position.scrollTop) || 0),
          updatedAt: Date.now(),
        }));
      } catch {}
    }

    function findScrollableAncestor(node) {
      let previewBody = null;
      try {
        previewBody = node ? node.closest('[data-textpreview-body]') : null;
      } catch {}
      if (previewBody) {
        try {
          const style = window.getComputedStyle(previewBody);
          if (style.overflowY === 'auto' || style.overflowY === 'scroll') return previewBody;
        } catch {}
      }
      let element = node ? node.parentElement : null;
      while (element && element !== document.body) {
        try {
          const style = window.getComputedStyle(element);
          if (style.overflowY === 'auto' || style.overflowY === 'scroll') return element;
        } catch {}
        element = element.parentElement;
      }
      return previewBody || null;
    }

    function asPdfBytes(value) {
      if (value instanceof Uint8Array) return value;
      if (value instanceof ArrayBuffer) return new Uint8Array(value);
      if (value && value.data instanceof Uint8Array) return value.data;
      if (value && value.data instanceof ArrayBuffer) return new Uint8Array(value.data);
      return undefined;
    }

    function pdfSourceSignature(filePath, data) {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data || []);
      let hash = 2166136261;
      const mix = (value) => {
        hash ^= value;
        hash = Math.imul(hash, 16777619);
      };
      mix(bytes.length & 255);
      mix((bytes.length >>> 8) & 255);
      mix((bytes.length >>> 16) & 255);
      mix((bytes.length >>> 24) & 255);
      const sampleSize = 32768;
      const starts = [
        0,
        Math.max(0, Math.floor(bytes.length / 2) - Math.floor(sampleSize / 2)),
        Math.max(0, bytes.length - sampleSize),
      ];
      for (const start of starts) {
        const end = Math.min(bytes.length, start + sampleSize);
        for (let index = start; index < end; index += 1) mix(bytes[index]);
      }
      return `${String(filePath).replace(/\\/g, '/').toLowerCase()}:${bytes.length}:${(hash >>> 0).toString(16)}`;
    }

    function evictPdfDocumentCache(protectedSignature) {
      if (pdfDocumentCache.size <= PDF_CACHE_LIMIT) return;
      const candidates = [...pdfDocumentCache.entries()]
        .filter(([signature, entry]) => signature !== protectedSignature && entry.refs === 0)
        .sort((left, right) => left[1].lastUsed - right[1].lastUsed);
      for (const [signature, entry] of candidates) {
        if (pdfDocumentCache.size <= PDF_CACHE_LIMIT) break;
        try {
          entry.task.destroy();
        } catch {}
        pdfDocumentCache.delete(signature);
      }
    }

    function sessionFileAddressFor(sessionId, hostPath) {
      const normalized = String(hostPath).trim().replace(/\\/g, '/').replace(/^(?:\.\/)+/, '');
      const encodedPath = normalized.split('/').map((segment) => encodeURIComponent(segment).replace(/%3A/gi, ':')).join('/');
      return `${FILE_ADDRESS_PREFIX}${encodeURIComponent(sessionId)}/${encodedPath}`;
    }

    function hostPathOfFile(file) {
      try {
        const bridge = typeof window !== 'undefined' ? window.__DSH_HOST_PATHS__ : undefined;
        if (bridge && typeof bridge.pathFor === 'function') {
          const viaBridge = bridge.pathFor(file);
          if (typeof viaBridge === 'string' && viaBridge.trim() !== '') return viaBridge;
        }
      } catch {}
      if (file && typeof file.path === 'string' && file.path.trim() !== '') return file.path;
      return '';
    }

    function extractNearbyContext(textContent, ux, uy) {
      if (!textContent || !Array.isArray(textContent.items)) return '';
      const items = [];
      for (const item of textContent.items) {
        if (!item || typeof item.str !== 'string' || item.str.trim() === '') continue;
        const transform = item.transform;
        if (!Array.isArray(transform) || transform.length < 6) continue;
        const tx = transform[4];
        const ty = transform[5];
        if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
        if (Math.abs(ty - uy) <= 70 && Math.abs(tx - ux) <= 320) items.push({ text: item.str.trim(), tx, ty });
      }
      if (items.length === 0) return '';
      items.sort((left, right) => {
        const bandLeft = Math.round(Math.abs(left.ty - uy) / 18);
        const bandRight = Math.round(Math.abs(right.ty - uy) / 18);
        return bandLeft - bandRight || right.ty - left.ty || left.tx - right.tx;
      });
      let text = '';
      for (const item of items) {
        const next = text === '' ? item.text : `${text} ${item.text}`;
        if (next.length > 600) break;
        text = next;
      }
      return text;
    }

    function MarkEditor(props) {
      const { mark, ordinal, t, busy, onSave, onRemove, onClose } = props;
      const [note, setNote] = useState(mark.note || '');
      const [answer, setAnswer] = useState(mark.answer || '');
      const [width, setWidth] = useState(String(mark.width || 200));
      const [fontSize, setFontSize] = useState(String(mark.fontSize || 12));

      useEffect(() => {
        setNote(mark.note || '');
        setAnswer(mark.answer || '');
        setWidth(String(mark.width || 200));
        setFontSize(String(mark.fontSize || 12));
      }, [mark.id, mark.note, mark.answer, mark.width, mark.fontSize]);

      const numericWidth = Number(width);
      const numericFont = Number(fontSize);
      const dirty = note !== (mark.note || '')
        || answer !== (mark.answer || '')
        || (Number.isFinite(numericWidth) ? Math.min(2000, Math.max(20, numericWidth)) : mark.width) !== mark.width
        || (Number.isFinite(numericFont) ? Math.min(72, Math.max(4, numericFont)) : mark.fontSize) !== mark.fontSize;
      const status = mark.applied ? t('statusApplied') : (mark.answer ? t('statusReady') : t('statusPending'));

      const submit = () => {
        onSave({
          id: mark.id,
          page: mark.page,
          x: mark.x,
          y: mark.y,
          width: Number.isFinite(numericWidth) ? Math.min(2000, Math.max(20, numericWidth)) : mark.width,
          fontSize: Number.isFinite(numericFont) ? Math.min(72, Math.max(4, numericFont)) : mark.fontSize,
          note,
          answer,
        });
      };

      return h('div', { className: 'pwa-editor', 'data-pdf-answers-editor': true },
        h('div', { className: 'pwa-editor-head' },
          h('span', { className: 'pwa-editor-title' }, `${t('markPin', { n: ordinal })} · ${t('markOnPage', { page: mark.page })}`),
          h('span', { className: 'pwa-status' }, status),
        ),
        h('div', { className: 'pwa-field' },
          h('label', { className: 'pwa-label', htmlFor: `pwa-note-${mark.id}` }, t('noteLabel')),
          h('textarea', {
            id: `pwa-note-${mark.id}`,
            className: 'pwa-textarea',
            value: note,
            rows: 2,
            placeholder: t('notePlaceholder'),
            onChange: (event) => setNote(event.target.value),
          }),
        ),
        h('div', { className: 'pwa-field' },
          h('label', { className: 'pwa-label', htmlFor: `pwa-answer-${mark.id}` }, t('answerLabel')),
          h('textarea', {
            id: `pwa-answer-${mark.id}`,
            className: 'pwa-textarea',
            value: answer,
            rows: 3,
            placeholder: t('answerPlaceholder'),
            onChange: (event) => setAnswer(event.target.value),
          }),
        ),
        h('div', { className: 'pwa-row' },
          h('div', { className: 'pwa-field' },
            h('label', { className: 'pwa-label', htmlFor: `pwa-width-${mark.id}` }, t('widthLabel')),
            h('input', {
              id: `pwa-width-${mark.id}`,
              className: 'pwa-input',
              type: 'number',
              min: 20,
              max: 2000,
              step: 10,
              value: width,
              onChange: (event) => setWidth(event.target.value),
            }),
          ),
          h('div', { className: 'pwa-field' },
            h('label', { className: 'pwa-label', htmlFor: `pwa-font-${mark.id}` }, t('fontLabel')),
            h('input', {
              id: `pwa-font-${mark.id}`,
              className: 'pwa-input',
              type: 'number',
              min: 4,
              max: 72,
              step: 1,
              value: fontSize,
              onChange: (event) => setFontSize(event.target.value),
            }),
          ),
        ),
        h('div', { className: 'pwa-actions' },
          h('button', {
            type: 'button',
            className: 'pwa-btn pwa-primary',
            disabled: busy !== null || !dirty,
            onClick: submit,
          }, busy === 'save' ? t('saving') : t('save')),
          h('button', {
            type: 'button',
            className: 'pwa-btn',
            disabled: busy !== null,
            onClick: () => onRemove(mark.id),
          }, t('remove')),
          h('button', {
            type: 'button',
            className: 'pwa-btn',
            disabled: busy !== null,
            onClick: onClose,
          }, t('close')),
        ),
      );
    }

    function CloseGlyph() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M4 4l8 8M12 4l-8 8', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }));
    }

    function PlusGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 14;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M8 3.2v9.6M3.2 8h9.6', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }));
    }

    function KeyboardGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 15;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('rect', { x: 1.5, y: 3.6, width: 13, height: 8.8, rx: 2, stroke: 'currentColor', strokeWidth: 1.2 }),
        h('path', {
          d: 'M4.1 6.6h.01M6.6 6.6h.01M9.1 6.6h.01M11.6 6.6h.01M4.5 9.4h7',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinecap: 'round',
        }));
    }

    function EyeGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 15;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', {
          d: 'M1.8 8s2.1-3.7 6.2-3.7S14.2 8 14.2 8s-2.1 3.7-6.2 3.7S1.8 8 1.8 8Z',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: 8, cy: 8, r: 1.8, stroke: 'currentColor', strokeWidth: 1.2 }));
    }

    function EyeOffGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 15;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', {
          d: 'M1.8 8s2.1-3.7 6.2-3.7S14.2 8 14.2 8s-2.1 3.7-6.2 3.7S1.8 8 1.8 8Z',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: 8, cy: 8, r: 1.8, stroke: 'currentColor', strokeWidth: 1.2 }),
        h('path', { d: 'M2.5 2.5l11 11', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }));
    }

    function UndoGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 15;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', {
          d: 'M5.2 4.2 2.4 7l2.8 2.8',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M2.7 7h6.4a4.1 4.1 0 1 1 0 8.2H6.6',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }));
    }

    function BakeGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 15;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', {
          d: 'M8 2.5v7.6M5 7.2 8 10.2l3-3',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('path', { d: 'M2.8 12.4h10.4', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }));
    }

    function PenGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 15;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', {
          d: 'M3 13l.7-3.1L11.2 2.4a1.3 1.3 0 0 1 1.8 0l.6.6a1.3 1.3 0 0 1 0 1.8L6.1 12.3 3 13Z',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinejoin: 'round',
        }),
        h('path', { d: 'M9.7 4l2.3 2.3', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' }));
    }

    function TargetGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 15;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('circle', { cx: 8, cy: 8, r: 4.3, stroke: 'currentColor', strokeWidth: 1.2 }),
        h('path', {
          d: 'M8 1.6v3.3M8 11.1v3.3M1.6 8h3.3M11.1 8h3.3',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinecap: 'round',
        }));
    }

    function PlayGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 14;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M4.5 2.6v10.8L13 8z' }));
    }

    function PauseGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 14;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M4 3h3v10H4zM9 3h3v10H9z' }));
    }

    function PrevGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 14;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M3.5 3h2v10h-2zM13 3L7 8l6 5z' }));
    }

    function NextGlyph(props) {
      const size = props && Number(props.size) > 0 ? Number(props.size) : 14;
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M10.5 3h2v10h-2zM3 3l6 5-6 5z' }));
    }

    function SlidersGlyph() {
      return h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', {
          d: 'M2.5 5h4.7M10.8 5h2.7M2.5 11h1.9M8 11h5.5',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          strokeLinecap: 'round',
        }),
        h('circle', { cx: 9, cy: 5, r: 1.6, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('circle', { cx: 6, cy: 11, r: 1.6, stroke: 'currentColor', strokeWidth: 1.3 }));
    }

    function CheckGlyph() {
      return h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M3.5 8.3l2.8 2.8 5.6-6.2', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }));
    }

    function AudioPlayer(props) {
      const { apiRef, track, sessionId, filePath, t, onChangePlaying, onClose, onPrev, onNext, hasMultiple } = props;
      const audioRef = useRef(null);
      const objectUrlRef = useRef(null);
      const requestRef = useRef(0);
      const aliveRef = useRef(true);
      const [loading, setLoading] = useState(false);
      const [playing, setPlaying] = useState(false);
      const [time, setTime] = useState(0);
      const [duration, setDuration] = useState(0);
      const [error, setError] = useState(null);

      const resetSource = useCallback(() => {
        const player = audioRef.current;
        if (player) {
          try {
            player.pause();
            player.removeAttribute('src');
            player.load();
          } catch {}
        }
        if (objectUrlRef.current) {
          try {
            URL.revokeObjectURL(objectUrlRef.current);
          } catch {}
          objectUrlRef.current = null;
        }
      }, []);

      const loadTrack = useCallback(async () => {
        const player = audioRef.current;
        if (!player || !track) return;
        const requestId = requestRef.current + 1;
        requestRef.current = requestId;
        resetSource();
        setError(null);
        setLoading(true);
        setPlaying(false);
        setTime(0);
        setDuration(0);
        onChangePlaying(false);
        try {
          const response = await fetch(audioStreamUrl(sessionId, filePath, track.file), { cache: 'no-store' });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const buffer = await response.arrayBuffer();
          if (!aliveRef.current || requestRef.current !== requestId) return;
          const url = URL.createObjectURL(new Blob([buffer], { type: track.mime || 'audio/mpeg' }));
          objectUrlRef.current = url;
          player.src = url;
          player.load();
          setLoading(false);
          const promise = player.play();
          if (promise) {
            promise.catch((playError) => {
              if (!aliveRef.current || requestRef.current !== requestId) return;
              setError(String(playError && playError.message || playError));
              setLoading(false);
              setPlaying(false);
              onChangePlaying(false);
            });
          }
        } catch (loadError) {
          if (!aliveRef.current || requestRef.current !== requestId) return;
          setError(String(loadError && loadError.message || loadError));
          setLoading(false);
          setPlaying(false);
          onChangePlaying(false);
        }
      }, [filePath, onChangePlaying, resetSource, sessionId, track]);

      const toggle = useCallback(() => {
        const player = audioRef.current;
        if (!player || !track) return;
        if (loading) return;
        if (!player.getAttribute('src')) {
          if (aliveRef.current) loadTrack();
          return;
        }
        if (player.paused) {
          if (player.ended) player.currentTime = 0;
          const promise = player.play();
          if (promise) {
            promise.catch((playError) => {
              if (!aliveRef.current) return;
              setError(String(playError && playError.message || playError));
              setPlaying(false);
              onChangePlaying(false);
            });
          }
        } else {
          player.pause();
        }
      }, [loading, loadTrack, onChangePlaying, track]);

      useEffect(() => {
        aliveRef.current = true;
        loadTrack();
        return () => {
          aliveRef.current = false;
          requestRef.current += 1;
          resetSource();
        };
      }, [loadTrack, resetSource]);

      useEffect(() => {
        if (!apiRef) return undefined;
        const api = { toggle };
        apiRef.current = api;
        return () => {
          if (apiRef.current === api) apiRef.current = null;
        };
      }, [apiRef, toggle]);

      const seek = useCallback((value) => {
        const player = audioRef.current;
        if (!player) return;
        const next = Number(value);
        if (!Number.isFinite(next)) return;
        try {
          player.currentTime = next;
        } catch {}
        setTime(next);
      }, []);

      const title = track ? `${track.title || track.file} · ${t('markOnPage', { page: track.page })}` : '';

      return h(React.Fragment, null,
        h('audio', {
          ref: audioRef,
          preload: 'none',
          style: { display: 'none' },
          onLoadedMetadata: (event) => {
            if (!aliveRef.current) return;
            const value = Number(event.currentTarget.duration);
            if (Number.isFinite(value)) setDuration(value);
            setLoading(false);
          },
          onDurationChange: (event) => {
            if (!aliveRef.current) return;
            const value = Number(event.currentTarget.duration);
            if (Number.isFinite(value)) setDuration(value);
          },
          onTimeUpdate: (event) => {
            if (aliveRef.current) setTime(event.currentTarget.currentTime || 0);
          },
          onPlay: () => {
            if (!aliveRef.current) return;
            setPlaying(true);
            setLoading(false);
            onChangePlaying(true);
          },
          onPlaying: () => {
            if (!aliveRef.current) return;
            setPlaying(true);
            setLoading(false);
            onChangePlaying(true);
          },
          onPause: () => {
            if (!aliveRef.current) return;
            setPlaying(false);
            onChangePlaying(false);
          },
          onEnded: (event) => {
            if (!aliveRef.current) return;
            setPlaying(false);
            setLoading(false);
            setTime(event.currentTarget.currentTime || 0);
            onChangePlaying(false);
          },
          onError: (event) => {
            if (!aliveRef.current) return;
            const code = event.currentTarget.error ? event.currentTarget.error.code : 0;
            setError(`media error ${code}`);
            setPlaying(false);
            setLoading(false);
            onChangePlaying(false);
          },
        }),
        h('div', {
          className: 'pwa-audio-player',
          role: 'region',
          'aria-label': t('audioPlayer'),
          'aria-busy': loading ? 'true' : undefined,
          'data-pwa-audio-player': true,
        },
        h('button', {
          type: 'button',
          className: 'pwa-audio-btn',
          disabled: loading,
          'aria-label': playing ? t('audioPause') : t('audioPlay'),
          title: playing ? t('audioPause') : t('audioPlay'),
          onClick: toggle,
        }, h(playing ? PauseGlyph : PlayGlyph)),
        h('div', { className: 'pwa-audio-main' },
          h('div', { className: 'pwa-audio-title', title }, title),
          h('div', { className: 'pwa-audio-progress' },
            h('span', { className: 'pwa-audio-time' }, formatTime(time)),
            h('input', {
              className: 'pwa-audio-range',
              type: 'range',
              min: 0,
              max: duration > 0 ? duration : 0,
              step: 0.1,
              value: duration > 0 ? Math.min(time, duration) : 0,
              disabled: !(duration > 0),
              'aria-label': t('audioSeek'),
              onChange: (event) => seek(event.target.value),
            }),
            h('span', { className: 'pwa-audio-time' }, formatTime(duration)),
          ),
          error ? h('div', { className: 'pwa-audio-error', role: 'alert' }, t('audioError', { message: error })) : null,
        ),
        hasMultiple ? h('button', {
          type: 'button',
          className: 'pwa-audio-btn',
          'aria-label': t('audioPrev'),
          title: t('audioPrev'),
          onClick: onPrev,
        }, h(PrevGlyph)) : null,
        hasMultiple ? h('button', {
          type: 'button',
          className: 'pwa-audio-btn',
          'aria-label': t('audioNext'),
          title: t('audioNext'),
          onClick: onNext,
        }, h(NextGlyph)) : null,
        h('button', {
          type: 'button',
          className: 'pwa-audio-btn',
          'aria-label': t('close'),
          title: t('close'),
          onClick: onClose,
        }, h(CloseGlyph))));
    }

    function MarkComposer(props) {
      const { mark, ordinal, anchorX, anchorY, boundsWidth, boundsHeight, t, busy, onSave, onRemove, onClose } = props;
      const [note, setNote] = useState(mark.note || '');
      const [answer, setAnswer] = useState(mark.answer || '');
      const [width, setWidth] = useState(String(mark.width || 200));
      const [fontSize, setFontSize] = useState(String(mark.fontSize || 12));
      const [more, setMore] = useState(Boolean(mark.note));
      const [confirmRollback, setConfirmRollback] = useState(false);
      const [box, setBox] = useState({ width: 0, height: 0 });
      const [baseline, setBaseline] = useState({
        note: mark.note || '',
        answer: mark.answer || '',
        width: Number(mark.width) || 200,
        fontSize: Number(mark.fontSize) || 12,
      });
      const rootRef = useRef(null);
      const inputRef = useRef(null);
      const saveInFlightRef = useRef(false);

      useEffect(() => {
        const node = rootRef.current;
        if (!node) return undefined;
        const measure = () => setBox({ width: node.offsetWidth, height: node.offsetHeight });
        measure();
        if (typeof ResizeObserver === 'function') {
          const observer = new ResizeObserver(measure);
          observer.observe(node);
          return () => observer.disconnect();
        }
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
      }, []);

      useEffect(() => {
        try {
          if (inputRef.current) inputRef.current.focus({ preventScroll: true });
        } catch {}
      }, []);

      useEffect(() => {
        const element = inputRef.current;
        if (!element) return;
        element.style.height = 'auto';
        element.style.height = `${Math.min(120, Math.max(38, element.scrollHeight))}px`;
      }, [answer]);

      const numericWidth = Number(width);
      const numericFont = Number(fontSize);
      const normalizedWidth = Number.isFinite(numericWidth) ? Math.min(2000, Math.max(20, numericWidth)) : baseline.width;
      const normalizedFont = Number.isFinite(numericFont) ? Math.min(72, Math.max(4, numericFont)) : baseline.fontSize;
      const dirty = note !== baseline.note
        || answer !== baseline.answer
        || normalizedWidth !== baseline.width
        || normalizedFont !== baseline.fontSize;
      const ready = dirty && busy === null;
      const hasMarkText = Boolean(
        answer.trim()
        || note.trim()
        || mark.applied
        || (mark.answer && String(mark.answer).trim())
        || (mark.note && String(mark.note).trim())
        || (mark.bakedAnswer && String(mark.bakedAnswer).trim()),
      );
      const requestRollback = useCallback(() => {
        if (busy !== null) return;
        if (hasMarkText) {
          setConfirmRollback(true);
          return;
        }
        onRemove(mark.id);
      }, [busy, hasMarkText, mark.id, onRemove]);

      const saveDraft = useCallback(async () => {
        if (busy !== null || saveInFlightRef.current || !dirty) return false;
        saveInFlightRef.current = true;
        try {
          const saved = {
            note,
            answer,
            width: normalizedWidth,
            fontSize: normalizedFont,
          };
          const ok = await onSave({
            id: mark.id,
            page: mark.page,
            x: mark.x,
            y: mark.y,
            ...saved,
          });
          if (ok) setBaseline(saved);
          return ok;
        } catch {
          return false;
        } finally {
          saveInFlightRef.current = false;
        }
      }, [answer, busy, dirty, mark.id, mark.page, mark.x, mark.y, normalizedFont, normalizedWidth, note, onSave]);

      const closeSafely = useCallback(async () => {
        if (busy !== null) return;
        if (dirty) {
          const ok = await saveDraft();
          if (!ok) return;
        }
        onClose();
      }, [busy, dirty, onClose, saveDraft]);

      const submit = useCallback(async () => {
        if (busy !== null) return;
        if (dirty) {
          const ok = await saveDraft();
          if (!ok) return;
        }
        onClose();
      }, [busy, dirty, onClose, saveDraft]);

      const status = mark.applied ? t('statusApplied') : (mark.answer ? t('statusReady') : t('statusPending'));
      const meta = `${t('markPin', { n: ordinal })} · ${t('markOnPage', { page: mark.page })} · ${status}`;
      const widthPx = Math.max(210, Math.min(390, boundsWidth - 20));
      const measuredWidth = box.width || widthPx;
      const measuredHeight = box.height || 132;
      const gap = 12;
      let left = anchorX + gap;
      if (left + measuredWidth > boundsWidth - 6) left = anchorX - gap - measuredWidth;
      left = Math.max(6, Math.min(left, Math.max(6, boundsWidth - measuredWidth - 6)));
      let top = anchorY + gap;
      if (top + measuredHeight > boundsHeight - 6) top = anchorY - gap - measuredHeight;
      top = Math.max(6, Math.min(top, Math.max(6, boundsHeight - measuredHeight - 6)));

      return h('div', {
        ref: rootRef,
        className: 'pwa-composer',
        role: 'group',
        'data-pdf-answers-composer': true,
        'aria-label': t('commentLabel'),
        style: { left: `${left}px`, top: `${top}px`, width: `${widthPx}px` },
        onClick: (event) => event.stopPropagation(),
        onBlur: (event) => {
          const next = event.relatedTarget;
          if (next && event.currentTarget.contains(next)) return;
          if (dirty && busy === null) void saveDraft();
        },
        onKeyDown: (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            if (confirmRollback) setConfirmRollback(false);
            else void closeSafely();
          }
        },
      },
      h('div', { className: 'pwa-composer-head' },
        h('span', { className: 'pwa-composer-meta', title: meta }, meta),
        h('button', {
          type: 'button',
          className: 'pwa-composer-close',
          disabled: busy !== null,
          'aria-label': t('close'),
          title: t('close'),
          onClick: () => { void closeSafely(); },
        }, h(CloseGlyph)),
      ),
      h('textarea', {
        ref: inputRef,
        className: 'pwa-composer-input',
        value: answer,
        rows: 1,
        placeholder: t('commentPlaceholder'),
        'aria-label': t('commentLabel'),
        onChange: (event) => setAnswer(event.target.value),
        onKeyDown: (event) => {
          const composing = event.nativeEvent && event.nativeEvent.isComposing;
          if (event.key === 'Enter' && !event.shiftKey && !composing) {
            event.preventDefault();
            submit();
          }
        },
      }),
      h('div', { className: 'pwa-composer-foot' },
        h('button', {
          type: 'button',
          className: 'pwa-composer-tool',
          'aria-pressed': more,
          'aria-label': t('moreFields'),
          title: t('moreFields'),
          disabled: busy === 'save',
          onClick: () => setMore((value) => !value),
        }, h(SlidersGlyph)),
        h('button', {
          type: 'button',
          className: 'pwa-composer-rollback',
          disabled: busy !== null || confirmRollback,
          'aria-label': t('rollbackMark'),
          title: t('rollbackMark'),
          onClick: requestRollback,
        }, h(UndoGlyph, { size: 13 }), h('span', null, t('rollbackMark'))),
        h('span', { className: 'pwa-composer-spacer' }),
        h('button', {
          type: 'button',
          className: 'pwa-composer-send',
          'data-ready': ready ? 'true' : 'false',
          disabled: busy !== null,
          'aria-label': t('save'),
          title: `${t('save')} · Enter`,
          onClick: submit,
        }, h(CheckGlyph)),
      ),
      confirmRollback ? h('div', {
        className: 'pwa-composer-confirm',
        role: 'group',
        'aria-label': t('rollbackMarkConfirm'),
      },
      h('p', { className: 'pwa-composer-confirm-text' }, t('rollbackMarkConfirm')),
      h('div', { className: 'pwa-composer-confirm-actions' },
        h('button', {
          type: 'button',
          className: 'pwa-btn pwa-btn-danger',
          disabled: busy !== null,
          onClick: () => onRemove(mark.id),
        }, t('rollbackYes')),
        h('button', {
          type: 'button',
          className: 'pwa-btn',
          disabled: busy !== null,
          onClick: () => setConfirmRollback(false),
        }, t('rollbackNo')),
      )) : null,
      more ? h('div', { className: 'pwa-composer-more' },
        h('div', { className: 'pwa-field' },
          h('label', { className: 'pwa-label', htmlFor: `pwa-note-${mark.id}` }, t('noteLabel')),
          h('textarea', {
            id: `pwa-note-${mark.id}`,
            className: 'pwa-textarea',
            value: note,
            rows: 2,
            placeholder: t('notePlaceholder'),
            onChange: (event) => setNote(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                submit();
              }
            },
          }),
        ),
        h('div', { className: 'pwa-row' },
          h('div', { className: 'pwa-field' },
            h('label', { className: 'pwa-label', htmlFor: `pwa-width-${mark.id}` }, t('widthLabel')),
            h('input', {
              id: `pwa-width-${mark.id}`,
              className: 'pwa-input',
              type: 'number',
              min: 20,
              max: 2000,
              step: 10,
              value: width,
              onChange: (event) => setWidth(event.target.value),
            }),
          ),
          h('div', { className: 'pwa-field' },
            h('label', { className: 'pwa-label', htmlFor: `pwa-font-${mark.id}` }, t('fontLabel')),
            h('input', {
              id: `pwa-font-${mark.id}`,
              className: 'pwa-input',
              type: 'number',
              min: 4,
              max: 72,
              step: 1,
              value: fontSize,
              onChange: (event) => setFontSize(event.target.value),
            }),
          ),
        ),
      ) : null);
    }

    function PdfPageView(props) {
      const {
        pdf,
        pageNumber,
        availableWidth,
        zoom,
        marks,
        ordinalById,
        selectedId,
        placing,
        hideMarks,
        onPlace,
        onSelect,
        editingMark,
        busy,
        onSaveMark,
        onRemoveMark,
        onCloseComposer,
        audioTracks,
        playingAudioId,
        onPlayAudio,
        drawing,
        inkStrokes,
        inkColor,
        inkWidth,
        onAddInkStroke,
        t,
      } = props;
      const [page, setPage] = useState(null);
      const [dims, setDims] = useState(null);
      const [visible, setVisible] = useState(false);
      const [renderError, setRenderError] = useState(null);
      const [activeInk, setActiveInk] = useState(null);
      const wrapperRef = useRef(null);
      const canvasRef = useRef(null);
      const textCacheRef = useRef(null);
      const inkStrokeRef = useRef(null);
      const inkLayerRef = useRef(null);

      useEffect(() => {
        if (drawing) return;
        const stroke = inkStrokeRef.current;
        if (stroke && inkLayerRef.current) {
          try {
            inkLayerRef.current.releasePointerCapture(stroke.pointerId);
          } catch {}
        }
        inkStrokeRef.current = null;
        setActiveInk(null);
      }, [drawing]);

      useEffect(() => {
        let alive = true;
        setPage(null);
        setDims(null);
        setRenderError(null);
        textCacheRef.current = null;
        pdf.getPage(pageNumber).then((loaded) => {
          if (!alive) return;
          const viewport = loaded.getViewport({ scale: 1 });
          setPage(loaded);
          setDims({ width: viewport.width, height: viewport.height });
        }, (error) => {
          if (alive) setRenderError(String(error && error.message || error));
        });
        return () => {
          alive = false;
        };
      }, [pdf, pageNumber]);

      useEffect(() => {
        const node = wrapperRef.current;
        if (!node) return;
        if (typeof IntersectionObserver !== 'function') {
          setVisible(true);
          return;
        }
        const observer = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setVisible(true);
              observer.disconnect();
              break;
            }
          }
        }, { root: null, rootMargin: '800px 0px' });
        observer.observe(node);
        return () => observer.disconnect();
      }, []);

      const cssScale = useMemo(() => {
        if (!dims) return 0;
        if (zoom === 'fit') return Math.max(0.05, availableWidth / dims.width);
        return zoom * (96 / 72);
      }, [dims, zoom, availableWidth]);

      useEffect(() => {
        if (!visible || !page || !dims || cssScale <= 0) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        let cancelled = false;
        let renderTask = null;
        const dpr = Math.min(typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1, 2);
        try {
          const pixelViewport = page.getViewport({ scale: cssScale * dpr });
          canvas.width = Math.max(1, Math.floor(pixelViewport.width));
          canvas.height = Math.max(1, Math.floor(pixelViewport.height));
          canvas.style.width = `${dims.width * cssScale}px`;
          canvas.style.height = `${dims.height * cssScale}px`;
          const context = canvas.getContext('2d', { alpha: false });
          if (!context) throw new Error('canvas 2D context is unavailable');
          renderTask = page.render({ canvasContext: context, canvas, viewport: pixelViewport });
          renderTask.promise.then(() => {
            if (!cancelled) setRenderError(null);
          }, (error) => {
            if (!cancelled && (!error || error.name !== 'RenderingCancelledException')) {
              setRenderError(String(error && error.message || error));
            }
          });
        } catch (error) {
          setRenderError(String(error && error.message || error));
        }
        return () => {
          cancelled = true;
          if (renderTask) {
            try {
              renderTask.cancel();
            } catch {}
          }
        };
      }, [visible, page, dims, cssScale]);

      const handleClick = useCallback(async (event) => {
        if (!placing || !page || !dims) return;
        const node = wrapperRef.current;
        if (!node) return;
        const rect = node.getBoundingClientRect();
        const baseViewport = page.getViewport({ scale: 1 });
        const [ux, uy] = baseViewport.convertToPdfPoint((event.clientX - rect.left) / cssScale, (event.clientY - rect.top) / cssScale);
        let context = '';
        try {
          if (textCacheRef.current === null) textCacheRef.current = await page.getTextContent();
          context = extractNearbyContext(textCacheRef.current, ux, uy);
        } catch {}
        onPlace(pageNumber, ux, uy, context);
      }, [placing, page, dims, cssScale, pageNumber, onPlace]);

      const displayWidth = dims ? dims.width * cssScale : Math.max(200, Math.min(availableWidth, 640));
      const displayHeight = dims ? dims.height * cssScale : displayWidth * 4 / 3;
      const pinViewport = page && dims ? page.getViewport({ scale: cssScale }) : null;
      const editPoint = pinViewport && editingMark ? pinViewport.convertToViewportPoint(editingMark.x, editingMark.y) : null;
      const audioHotspots = pinViewport && !placing && Array.isArray(audioTracks) && audioTracks.length > 0
        ? audioTracks.map((track) => {
          let first;
          let second;
          try {
            first = pinViewport.convertToViewportPoint(track.rect[0], track.rect[1]);
            second = pinViewport.convertToViewportPoint(track.rect[2], track.rect[3]);
          } catch {
            return null;
          }
          if (!Array.isArray(first) || !Array.isArray(second)) return null;
          const left = Math.min(first[0], second[0]);
          const top = Math.min(first[1], second[1]);
          const width = Math.max(22, Math.abs(second[0] - first[0]));
          const height = Math.max(22, Math.abs(second[1] - first[1]));
          const x = Math.max(0, Math.min((first[0] + second[0]) / 2 - width / 2, displayWidth - width));
          const y = Math.max(0, Math.min((first[1] + second[1]) / 2 - height / 2, displayHeight - height));
          const playing = playingAudioId === track.id;
          const label = track.title || track.file;
          return h('button', {
            key: track.id,
            type: 'button',
            className: 'pwa-audio-hotspot',
            'data-playing': playing ? 'true' : undefined,
            'aria-label': `${t('audioPlay')}: ${label}`,
            title: label,
            style: { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` },
            onClick: (event) => {
              event.stopPropagation();
              onPlayAudio(track);
            },
          }, h(playing ? PauseGlyph : PlayGlyph, { size: 13 }));
        }).filter(Boolean)
        : null;

      const startInk = (event) => {
        if (!drawing || !pinViewport || !wrapperRef.current) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (event.isPrimary === false) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = wrapperRef.current.getBoundingClientRect();
        const point = pinViewport.convertToPdfPoint(event.clientX - rect.left, event.clientY - rect.top);
        const stroke = {
          pointerId: event.pointerId,
          page: pageNumber,
          color: inkColor,
          width: inkWidth,
          points: [[Math.round(point[0] * 100) / 100, Math.round(point[1] * 100) / 100]],
        };
        inkStrokeRef.current = stroke;
        setActiveInk({ ...stroke, points: stroke.points.slice() });
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {}
      };

      const moveInk = (event) => {
        const stroke = inkStrokeRef.current;
        if (!stroke || stroke.pointerId !== event.pointerId || !pinViewport || !wrapperRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = wrapperRef.current.getBoundingClientRect();
        const point = pinViewport.convertToPdfPoint(event.clientX - rect.left, event.clientY - rect.top);
        const last = stroke.points[stroke.points.length - 1];
        if (stroke.points.length >= MAX_STROKE_POINTS) return;
        if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 0.4) return;
        stroke.points.push([Math.round(point[0] * 100) / 100, Math.round(point[1] * 100) / 100]);
        setActiveInk({ ...stroke, points: stroke.points.slice() });
      };

      const endInk = (event) => {
        const stroke = inkStrokeRef.current;
        if (!stroke || stroke.pointerId !== event.pointerId) return;
        event.preventDefault();
        event.stopPropagation();
        inkStrokeRef.current = null;
        setActiveInk(null);
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {}
        const points = stroke.points.slice();
        if (points.length === 1) points.push([points[0][0] + 0.01, points[0][1]]);
        if (points.length >= 2) {
          onAddInkStroke({ page: stroke.page, color: stroke.color, width: stroke.width, points });
        }
      };

      const pageStrokes = Array.isArray(inkStrokes) ? inkStrokes : EMPTY_STROKES;
      const activeForPage = activeInk && activeInk.page === pageNumber ? activeInk : null;
      const toSvgPoints = (points) => {
        if (!pinViewport) return '';
        let result = '';
        for (const point of points) {
          let viewportPoint;
          try {
            viewportPoint = pinViewport.convertToViewportPoint(point[0], point[1]);
          } catch {
            continue;
          }
          if (!Array.isArray(viewportPoint) || !Number.isFinite(viewportPoint[0]) || !Number.isFinite(viewportPoint[1])) continue;
          result += `${result ? ' ' : ''}${viewportPoint[0].toFixed(2)},${viewportPoint[1].toFixed(2)}`;
        }
        return result;
      };
      const shouldRenderInk = Boolean(pinViewport && (drawing || pageStrokes.length > 0 || activeForPage));
      const inkLayer = shouldRenderInk ? h('div', {
        ref: inkLayerRef,
        className: 'pwa-ink-layer',
        'data-drawing': drawing ? 'true' : undefined,
        onPointerDown: startInk,
        onPointerMove: moveInk,
        onPointerUp: endInk,
        onPointerCancel: endInk,
        onLostPointerCapture: endInk,
      },
      h('svg', {
        width: displayWidth,
        height: displayHeight,
        viewBox: `0 0 ${displayWidth} ${displayHeight}`,
        'aria-hidden': true,
        focusable: 'false',
      },
      pageStrokes.map((stroke) => {
        const points = toSvgPoints(stroke.points);
        if (!points) return null;
        return h('polyline', {
          key: stroke.id,
          points,
          fill: 'none',
          stroke: stroke.color,
          strokeWidth: Math.max(0.5, stroke.width * cssScale),
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        });
      }),
      activeForPage ? h('polyline', {
        points: toSvgPoints(activeForPage.points),
        fill: 'none',
        stroke: activeForPage.color,
        strokeWidth: Math.max(0.5, activeForPage.width * cssScale),
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }) : null)) : null;

      return h('div', {
        ref: wrapperRef,
        className: 'pwa-page',
        'data-placing': placing ? 'true' : undefined,
        'data-page-number': pageNumber,
        'data-dims': dims ? 'ready' : 'pending',
        'aria-label': t('pageLabel', { page: pageNumber }),
        style: { width: `${displayWidth}px`, height: `${displayHeight}px` },
        onClick: handleClick,
      },
      h('canvas', { ref: canvasRef, className: 'pwa-canvas' }),
      renderError ? h('div', { className: 'pwa-page-error', role: 'alert' }, renderError) : null,
      audioHotspots,
      inkLayer,
      pinViewport && (!hideMarks || placing || Boolean(selectedId)) ? marks.map((mark) => {
        const ordinal = ordinalById.get(mark.id) || '?';
        const [vx, vy] = pinViewport.convertToViewportPoint(mark.x, mark.y);
        const state = mark.applied ? 'applied' : (mark.answer ? 'ready' : 'pending');
        const pinTitle = mark.note ? `${t('markPin', { n: ordinal })} — ${mark.note.slice(0, 80)}` : t('markPin', { n: ordinal });
        return h('button', {
          key: mark.id,
          type: 'button',
          className: 'pwa-pin',
          'data-state': state,
          'data-selected': selectedId === mark.id ? 'true' : undefined,
          'aria-label': pinTitle,
          title: pinTitle,
          style: { left: `${vx}px`, top: `${vy}px` },
          onClick: (event) => {
            event.stopPropagation();
            onSelect(mark.id);
          },
        }, String(ordinal));
      }) : null,
      editPoint && editingMark ? h(MarkComposer, {
        key: editingMark.id,
        mark: editingMark,
        ordinal: ordinalById.get(editingMark.id) || '?',
        anchorX: editPoint[0],
        anchorY: editPoint[1],
        boundsWidth: displayWidth,
        boundsHeight: displayHeight,
        t,
        busy,
        onSave: onSaveMark,
        onRemove: onRemoveMark,
        onClose: onCloseComposer,
      }) : null);
    }

    function PdfAnswersBody(props) {
      const t = props.t || ((key, vars) => {
        const dict = ru;
        let text = dict[key] || key;
        if (vars) for (const name of Object.keys(vars)) text = text.replace(`{${name}}`, String(vars[name]));
        return text;
      });
      const addressInfo = useMemo(() => parseFileAddress(props.resourceAddress), [props.resourceAddress]);
      const contentBytes = props.content && props.content.kind === 'bytes' ? props.content.data : undefined;
      const [overrideBytes, setOverrideBytes] = useState(null);
      const data = overrideBytes || contentBytes;

      const [pdfState, setPdfState] = useState({ status: 'empty' });
      const [reloadAttempt, setReloadAttempt] = useState(0);
      const [marks, setMarks] = useState(EMPTY_MARKS);
      const [stateLoaded, setStateLoaded] = useState(false);
      const [selectedId, setSelectedId] = useState(null);
      const [placing, setPlacing] = useState(false);
      const [zoom, setZoom] = useState('fit');
      const [busy, setBusy] = useState(null);
      const [error, setError] = useState(null);
      const [notice, setNotice] = useState(null);
      const [hasBackup, setHasBackup] = useState(false);
      const [confirmRestore, setConfirmRestore] = useState(false);
      const [hideMarks, setHideMarks] = useState(readHideMarksPreference);
      const [createMarkShortcut, setCreateMarkShortcut] = useState(readCreateMarkShortcut);
      const [shortcutOpen, setShortcutOpen] = useState(false);
      const [capturingShortcut, setCapturingShortcut] = useState(false);
      const [audioMeta, setAudioMeta] = useState({ tracks: EMPTY_TRACKS });
      const [currentAudioId, setCurrentAudioId] = useState(null);
      const [audioPlaying, setAudioPlaying] = useState(false);
      const [strokes, setStrokes] = useState(EMPTY_STROKES);
      const [drawing, setDrawing] = useState(false);
      const [containerWidth, setContainerWidth] = useState(0);
      const rootRef = useRef(null);
      const stampRef = useRef(null);
      const refreshBytesRef = useRef(null);
      const pollErrorRef = useRef(null);
      const audioPlayerApiRef = useRef(null);
      const shortcutUiRef = useRef(null);
      const inkQueueRef = useRef(Promise.resolve());

      const sessionId = addressInfo ? addressInfo.sessionId : '';
      const filePath = addressInfo ? addressInfo.path : '';
      const readPdfBytes = props.readPdfBytes;

      useEffect(() => {
        setOverrideBytes(null);
      }, [contentBytes]);

      useEffect(() => {
        const dataBytes = asPdfBytes(data);
        if (!addressInfo || !dataBytes) {
          setPdfState({ status: 'empty' });
          return undefined;
        }
        let alive = true;
        let task = null;
        let usedEntry = null;
        const signature = pdfSourceSignature(filePath, dataBytes);
        const cached = pdfDocumentCache.get(signature);
        if (cached && cached.pdf) {
          cached.refs += 1;
          cached.lastUsed = Date.now();
          usedEntry = cached;
          setPdfState({ status: 'ready', pdf: cached.pdf, numPages: cached.pdf.numPages });
          return () => {
            usedEntry.refs = Math.max(0, usedEntry.refs - 1);
            usedEntry.lastUsed = Date.now();
          };
        }
        setPdfState({ status: 'loading' });
        (async () => {
          try {
            const pdfjs = await ensurePdfjs();
            if (!alive) return;
            const source = dataBytes;
            const base = assetBaseUrl();
            task = pdfjs.getDocument({
              data: source.slice(),
              cMapUrl: `${base}cmaps/`,
              cMapPacked: true,
              standardFontDataUrl: `${base}standard_fonts/`,
              wasmUrl: `${base}wasm/`,
              isEvalSupported: false,
              useSystemFonts: false,
            });
            const pdf = await task.promise;
            if (!alive) {
              try {
                task.destroy();
              } catch {}
              return;
            }
            const existing = pdfDocumentCache.get(signature);
            if (existing && existing.pdf && existing.task !== task) {
              existing.refs += 1;
              existing.lastUsed = Date.now();
              usedEntry = existing;
              try {
                task.destroy();
              } catch {}
              task = null;
            } else {
              const entry = { pdf, task, refs: 1, lastUsed: Date.now() };
              pdfDocumentCache.set(signature, entry);
              usedEntry = entry;
              evictPdfDocumentCache(signature);
            }
            setPdfState({ status: 'ready', pdf: usedEntry.pdf, numPages: usedEntry.pdf.numPages });
          } catch (loadError) {
            if (alive) setPdfState({ status: 'error', error: String(loadError && loadError.message || loadError) });
            if (task) {
              try {
                task.destroy();
              } catch {}
              task = null;
            }
          }
        })();
        return () => {
          alive = false;
          if (usedEntry) {
            usedEntry.refs = Math.max(0, usedEntry.refs - 1);
            usedEntry.lastUsed = Date.now();
          } else if (task) {
            try {
              task.destroy();
            } catch {}
          }
        };
      }, [addressInfo, data, sessionId, filePath, reloadAttempt]);

      useEffect(() => {
        if (!sessionId || !filePath) return undefined;
        const root = rootRef.current;
        if (!root) return undefined;
        const scroller = findScrollableAncestor(root);
        if (!scroller) return undefined;

        const saved = readReadingPosition(filePath);
        const state = {
          pending: Boolean(saved),
          cancelled: false,
          restored: false,
          timer: null,
          restoreTimer: null,
          snapshot: null,
          deadline: Date.now() + 12000,
        };

        const pagesNow = () => Array.from(root.querySelectorAll('.pwa-page[data-page-number]'));
        const capture = () => {
          const pages = pagesNow();
          if (pages.length === 0) return null;
          const scrollTop = scroller.scrollTop;
          const scrollerRect = scroller.getBoundingClientRect();
          let anchor = null;
          for (const node of pages) {
            const rect = node.getBoundingClientRect();
            const top = rect.top - scrollerRect.top + scrollTop;
            if (top + rect.height > scrollTop) {
              anchor = {
                page: Number(node.getAttribute('data-page-number')) || 1,
                top,
                height: rect.height,
              };
              break;
            }
          }
          if (!anchor) {
            const last = pages[pages.length - 1];
            const rect = last.getBoundingClientRect();
            anchor = {
              page: Number(last.getAttribute('data-page-number')) || 1,
              top: rect.top - scrollerRect.top + scrollTop,
              height: rect.height,
            };
          }
          const snapshot = {
            page: anchor.page,
            ratio: anchor.height > 0 ? Math.max(0, Math.min(1, (scrollTop - anchor.top) / anchor.height)) : 0,
            scrollTop,
          };
          state.snapshot = snapshot;
          return snapshot;
        };
        const stopRestore = () => {
          if (state.restoreTimer !== null) {
            window.clearInterval(state.restoreTimer);
            state.restoreTimer = null;
          }
        };
        const flush = () => {
          if (state.timer !== null) {
            window.clearTimeout(state.timer);
            state.timer = null;
          }
          if (state.pending) return;
          const snapshot = capture() || state.snapshot;
          if (snapshot) writeReadingPosition(filePath, snapshot);
        };
        const scheduleFlush = () => {
          if (state.timer !== null) return;
          state.timer = window.setTimeout(() => {
            state.timer = null;
            const snapshot = capture() || state.snapshot;
            if (snapshot) writeReadingPosition(filePath, snapshot);
          }, 100);
        };
        const onScroll = () => {
          if (!state.pending) scheduleFlush();
        };
        const onUserIntent = () => {
          if (!state.pending) return;
          state.cancelled = true;
          state.pending = false;
          stopRestore();
          scheduleFlush();
        };
        const onKeyDown = (event) => {
          if (!state.pending) return;
          const target = event.target;
          if (target === scroller || (target && typeof target === 'object' && root.contains(target))) onUserIntent();
        };
        const onScrollbarPointerDown = (event) => {
          if (!state.pending) return;
          const rect = scroller.getBoundingClientRect();
          const scrollbarWidth = scroller.offsetWidth - scroller.clientWidth;
          if (scrollbarWidth > 0 && event.clientX >= rect.left + scroller.clientWidth) onUserIntent();
        };
        const restore = () => {
          if (!saved || state.cancelled || state.restored) return true;
          if (Date.now() > state.deadline) {
            state.cancelled = true;
            state.pending = false;
            return true;
          }
          const pages = pagesNow();
          if (pages.length < saved.page) return false;
          const relevant = pages.filter((node) => Number(node.getAttribute('data-page-number')) <= saved.page);
          if (relevant.some((node) => node.getAttribute('data-dims') !== 'ready')) return false;
          const target = pages.find((node) => Number(node.getAttribute('data-page-number')) === saved.page) || relevant[relevant.length - 1];
          if (!target) {
            state.cancelled = true;
            state.pending = false;
            return true;
          }
          const scrollerRect = scroller.getBoundingClientRect();
          const targetRect = target.getBoundingClientRect();
          let targetScroll = (targetRect.top - scrollerRect.top + scroller.scrollTop) + targetRect.height * saved.ratio;
          if (saved.scrollTop <= 1) targetScroll = 0;
          state.restored = true;
          state.pending = false;
          scroller.scrollTop = Math.max(0, targetScroll);
          window.requestAnimationFrame(() => {
            if (state.cancelled) return;
            const snapshot = capture();
            if (snapshot) writeReadingPosition(filePath, snapshot);
          });
          return true;
        };

        scroller.addEventListener('scroll', onScroll, { passive: true });
        scroller.addEventListener('scrollend', flush);
        scroller.addEventListener('wheel', onUserIntent, { passive: true });
        scroller.addEventListener('touchstart', onUserIntent, { passive: true });
        scroller.addEventListener('pointerdown', onScrollbarPointerDown);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('pagehide', flush);
        const onVisibility = () => {
          if (document.visibilityState === 'hidden') flush();
        };
        document.addEventListener('visibilitychange', onVisibility);

        if (saved && pdfState.status === 'ready') {
          if (!restore()) {
            state.restoreTimer = window.setInterval(() => {
              if (restore()) stopRestore();
            }, 60);
          }
        }

        return () => {
          stopRestore();
          if (state.timer !== null) {
            window.clearTimeout(state.timer);
            state.timer = null;
          }
          scroller.removeEventListener('scroll', onScroll);
          scroller.removeEventListener('scrollend', flush);
          scroller.removeEventListener('wheel', onUserIntent);
          scroller.removeEventListener('touchstart', onUserIntent);
          scroller.removeEventListener('pointerdown', onScrollbarPointerDown);
          window.removeEventListener('keydown', onKeyDown);
          window.removeEventListener('pagehide', flush);
          document.removeEventListener('visibilitychange', onVisibility);
          if (!state.pending && state.snapshot) writeReadingPosition(filePath, state.snapshot);
        };
      }, [sessionId, filePath, pdfState.status, pdfState.numPages]);

      const refreshMarks = useCallback(async () => {
        if (!sessionId || !filePath) return;
        try {
          const result = await requestJson(stateUrl(sessionId, filePath));
          const nextMarks = normalizeMarks(result.marks);
          setMarks(nextMarks);
          setStateLoaded(true);
          if (typeof result.baseExists === 'boolean') setHasBackup(result.baseExists);
          const pollError = pollErrorRef.current;
          pollErrorRef.current = null;
          if (pollError !== null) {
            setError((current) => (current === pollError ? null : current));
          }
          if (result.fileStamp) {
            if (stampRef.current !== null && result.fileStamp !== stampRef.current) {
              if (refreshBytesRef.current) refreshBytesRef.current();
            }
            stampRef.current = result.fileStamp;
          }
          setSelectedId((current) => (current && nextMarks.some((mark) => mark.id === current) ? current : null));
        } catch (refreshError) {
          setStateLoaded(true);
          const message = String(refreshError && refreshError.message || refreshError);
          const previousPollError = pollErrorRef.current;
          pollErrorRef.current = message;
          setError((current) => (current === null || current === previousPollError ? message : current));
        }
      }, [sessionId, filePath]);

      useEffect(() => {
        stampRef.current = null;
        pollErrorRef.current = null;
        setMarks(EMPTY_MARKS);
        setStateLoaded(false);
        setSelectedId(null);
        setPlacing(false);
        setNotice(null);
        setError(null);
        setHasBackup(false);
        setConfirmRestore(false);
        setStrokes(EMPTY_STROKES);
        setDrawing(false);
        if (!sessionId || !filePath) return undefined;
        refreshMarks();
        const timer = setInterval(refreshMarks, 2000);
        return () => clearInterval(timer);
      }, [refreshMarks, sessionId, filePath]);

      useEffect(() => {
        let alive = true;
        setStrokes(EMPTY_STROKES);
        if (!sessionId || !filePath) return () => { alive = false; };
        (async () => {
          try {
            const result = await requestJson(inkUrl(sessionId, filePath), undefined, 12000);
            if (alive) setStrokes(normalizeStrokes(result.strokes));
          } catch {
            if (alive) setStrokes(EMPTY_STROKES);
          }
        })();
        return () => { alive = false; };
      }, [sessionId, filePath]);

      useEffect(() => {
        let alive = true;
        setAudioMeta({ tracks: EMPTY_TRACKS });
        if (!sessionId || !filePath) return () => { alive = false; };
        (async () => {
          try {
            const result = await requestJson(audioMetadataUrl(sessionId, filePath));
            if (alive) setAudioMeta({ tracks: normalizeAudioTracks(result.tracks) });
          } catch {
            if (alive) setAudioMeta({ tracks: EMPTY_TRACKS });
          }
        })();
        return () => { alive = false; };
      }, [sessionId, filePath]);

      useEffect(() => {
        setCurrentAudioId(null);
        setAudioPlaying(false);
      }, [sessionId, filePath]);

      const reloadPdfBytes = useCallback(async () => {
        if (!sessionId || !filePath || typeof readPdfBytes !== 'function') return false;
        try {
          const result = await readPdfBytes(sessionId, filePath);
          const bytes = asPdfBytes(result);
          if (bytes) {
            setOverrideBytes(bytes);
            return true;
          }
        } catch {}
        return false;
      }, [readPdfBytes, sessionId, filePath]);
      refreshBytesRef.current = reloadPdfBytes;

      useEffect(() => {
        const node = rootRef.current;
        if (!node) return undefined;
        const measure = () => setContainerWidth(node.clientWidth);
        measure();
        if (typeof ResizeObserver === 'function') {
          const observer = new ResizeObserver(measure);
          observer.observe(node);
          return () => observer.disconnect();
        }
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
      }, []);

      const availableWidth = Math.max(140, containerWidth > 0 ? containerWidth - 26 : 360);
      const ordinalById = useMemo(() => new Map(marks.map((mark, index) => [mark.id, index + 1])), [marks]);
      const marksByPage = useMemo(() => {
        const grouped = new Map();
        for (const mark of marks) {
          const list = grouped.get(mark.page);
          if (list) list.push(mark);
          else grouped.set(mark.page, [mark]);
        }
        return grouped;
      }, [marks]);
      const selected = selectedId ? marks.find((mark) => mark.id === selectedId) || null : null;
      const strokesByPage = useMemo(() => {
        const grouped = new Map();
        for (const stroke of strokes) {
          const list = grouped.get(stroke.page);
          if (list) list.push(stroke);
          else grouped.set(stroke.page, [stroke]);
        }
        return grouped;
      }, [strokes]);
      const currentAudioTrack = useMemo(() => {
        if (!currentAudioId) return null;
        return audioMeta.tracks.find((track) => track.id === currentAudioId) || null;
      }, [audioMeta.tracks, currentAudioId]);
      const audioTracksByPage = useMemo(() => {
        const grouped = new Map();
        for (const track of audioMeta.tracks) {
          const list = grouped.get(track.page);
          if (list) list.push(track);
          else grouped.set(track.page, [track]);
        }
        return grouped;
      }, [audioMeta.tracks]);
      const handleAudioPlayingChange = useCallback((value) => setAudioPlaying(value === true), []);
      const closeAudio = useCallback(() => {
        setCurrentAudioId(null);
        setAudioPlaying(false);
      }, []);
      const handlePlayAudio = useCallback((track) => {
        if (!track) return;
        if (currentAudioId === track.id) {
          if (audioPlayerApiRef.current) audioPlayerApiRef.current.toggle();
          return;
        }
        setAudioPlaying(false);
        setCurrentAudioId(track.id);
      }, [currentAudioId]);
      const playAdjacentAudio = useCallback((direction) => {
        const tracks = audioMeta.tracks;
        if (tracks.length === 0) return;
        let index = tracks.findIndex((track) => track.id === currentAudioId);
        if (index < 0) index = direction > 0 ? -1 : 0;
        const next = tracks[(index + direction + tracks.length) % tracks.length];
        if (!next) return;
        setAudioPlaying(false);
        setCurrentAudioId(next.id);
      }, [audioMeta.tracks, currentAudioId]);

      const placeMarker = useCallback(async (pageNumber, x, y, context) => {
        if (!sessionId || !filePath) return;
        setPlacing(false);
        setBusy('save');
        setError(null);
        setNotice(null);
        const mark = {
          page: pageNumber,
          x,
          y,
          width: 200,
          fontSize: 12,
          note: '',
          answer: '',
          context: context || '',
        };
        try {
          const result = await requestJson(`${API_PREFIX}/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, path: filePath, action: 'upsert', mark }),
          });
          setMarks(normalizeMarks(result.marks));
          if (result.fileStamp) stampRef.current = result.fileStamp;
          if (typeof result.baseExists === 'boolean') setHasBackup(result.baseExists);
          setSelectedId(result.markId || null);
        } catch (saveError) {
          setError(String(saveError && saveError.message || saveError));
        } finally {
          setBusy(null);
        }
      }, [sessionId, filePath]);

      const saveMark = useCallback(async (mark) => {
        if (!sessionId || !filePath) return false;
        setBusy('save');
        setError(null);
        setNotice(null);
        try {
          const result = await requestJson(`${API_PREFIX}/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, path: filePath, action: 'upsert', mark }),
          });
          setMarks(normalizeMarks(result.marks));
          if (result.fileStamp) stampRef.current = result.fileStamp;
          if (typeof result.baseExists === 'boolean') setHasBackup(result.baseExists);
          setNotice(t('saved'));
          return true;
        } catch (saveError) {
          setError(String(saveError && saveError.message || saveError));
          return false;
        } finally {
          setBusy(null);
        }
      }, [sessionId, filePath, t]);

      const removeMark = useCallback(async (id) => {
        if (!sessionId || !filePath) return;
        await inkQueueRef.current;
        const before = stampRef.current;
        setBusy('save');
        setError(null);
        setNotice(null);
        try {
          const result = await requestJson(`${API_PREFIX}/rollback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, path: filePath, id }),
          });
          setMarks(normalizeMarks(result.marks));
          if (Array.isArray(result.strokes)) setStrokes(normalizeStrokes(result.strokes));
          if (typeof result.baseExists === 'boolean') setHasBackup(result.baseExists);
          setSelectedId((current) => (current === id ? null : current));
          setNotice(typeof result.message === 'string' && result.message ? result.message : t('saved'));
          if (result.fileStamp) {
            stampRef.current = result.fileStamp;
            if (result.fileStamp !== before) await reloadPdfBytes();
          }
        } catch (removeError) {
          setError(String(removeError && removeError.message || removeError));
        } finally {
          setBusy(null);
        }
      }, [sessionId, filePath, reloadPdfBytes, t]);

      const applyMarks = useCallback(async () => {
        if (!sessionId || !filePath) return;
        setDrawing(false);
        const before = stampRef.current;
        setBusy('apply');
        setError(null);
        setNotice(null);
        setConfirmRestore(false);
        try {
          await inkQueueRef.current;
          const result = await requestJson(`${API_PREFIX}/apply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, path: filePath }),
          });
          setMarks(normalizeMarks(result.marks));
          if (Array.isArray(result.strokes)) setStrokes(normalizeStrokes(result.strokes));
          if (typeof result.baseExists === 'boolean') setHasBackup(result.baseExists);
          setNotice(typeof result.message === 'string' && result.message ? result.message : t('saved'));
          if (result.fileStamp) {
            stampRef.current = result.fileStamp;
            if (before !== null && result.fileStamp !== before) await reloadPdfBytes();
          }
        } catch (applyError) {
          setError(String(applyError && applyError.message || applyError));
        } finally {
          setBusy(null);
        }
      }, [sessionId, filePath, reloadPdfBytes, t]);

      const rollbackPdf = useCallback(async () => {
        if (!sessionId || !filePath) return;
        await inkQueueRef.current;
        const before = stampRef.current;
        setBusy('rollback');
        setError(null);
        setNotice(null);
        try {
          const result = await requestJson(`${API_PREFIX}/rollback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, path: filePath }),
          });
          setMarks(normalizeMarks(result.marks));
          if (Array.isArray(result.strokes)) setStrokes(normalizeStrokes(result.strokes));
          setSelectedId(null);
          setPlacing(false);
          setConfirmRestore(false);
          if (typeof result.baseExists === 'boolean') setHasBackup(result.baseExists);
          setNotice(typeof result.message === 'string' && result.message ? result.message : t('saved'));
          if (result.fileStamp) {
            stampRef.current = result.fileStamp;
            if (result.fileStamp !== before) await reloadPdfBytes();
          }
        } catch (rollbackError) {
          setError(String(rollbackError && rollbackError.message || rollbackError));
        } finally {
          setBusy(null);
        }
      }, [sessionId, filePath, reloadPdfBytes, t]);

      const enqueueInk = useCallback((task) => {
        const next = inkQueueRef.current.catch(() => {}).then(task);
        inkQueueRef.current = next.catch(() => {});
        return next;
      }, []);
      const addInkStroke = useCallback((rawStroke) => {
        if (!sessionId || !filePath || !drawing || busy !== null) return;
        const stroke = {
          id: newStrokeId(),
          page: rawStroke.page,
          color: rawStroke.color || INK_COLOR,
          width: rawStroke.width || INK_WIDTH,
          points: rawStroke.points,
        };
        setStrokes((current) => [...current, stroke]);
        enqueueInk(async () => {
          try {
            await requestJson(`${API_PREFIX}/ink`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sessionId, path: filePath, action: 'add', stroke }),
            }, 12000);
          } catch (inkError) {
            setStrokes((current) => current.filter((entry) => entry.id !== stroke.id));
            setError(String(inkError && inkError.message || inkError));
          }
        });
      }, [busy, drawing, enqueueInk, filePath, sessionId]);
      const undoInk = useCallback(() => {
        if (busy !== null || strokes.length === 0) return;
        const last = strokes[strokes.length - 1];
        setStrokes((current) => current.filter((entry) => entry.id !== last.id));
        enqueueInk(async () => {
          try {
            await requestJson(`${API_PREFIX}/ink`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sessionId, path: filePath, action: 'remove', id: last.id }),
            }, 12000);
          } catch (inkError) {
            setError(String(inkError && inkError.message || inkError));
            try {
              const result = await requestJson(inkUrl(sessionId, filePath), undefined, 12000);
              setStrokes(normalizeStrokes(result.strokes));
            } catch {
              setStrokes((current) => (current.some((entry) => entry.id === last.id) ? current : [...current, last]));
            }
          }
        });
      }, [busy, enqueueInk, filePath, sessionId, strokes]);

      const selectMark = useCallback((id) => {
        setPlacing(false);
        setSelectedId(id);
      }, []);

      const closeComposer = useCallback(() => setSelectedId(null), []);
      const togglePlacement = useCallback(() => {
        if (busy !== null || pdfState.status !== 'ready') return;
        setConfirmRestore(false);
        if (placing) {
          setPlacing(false);
          return;
        }
        setDrawing(false);
        setSelectedId(null);
        setPlacing(true);
      }, [busy, pdfState.status, placing]);
      const toggleDrawing = useCallback(() => {
        if (busy !== null || pdfState.status !== 'ready') return;
        setDrawing((current) => {
          const next = !current;
          if (next) {
            setPlacing(false);
            setSelectedId(null);
            setConfirmRestore(false);
          }
          return next;
        });
      }, [busy, pdfState.status]);
      const toggleMarksVisibility = useCallback(() => {
        setPlacing(false);
        setSelectedId(null);
        setConfirmRestore(false);
        setHideMarks((current) => {
          const next = !current;
          writeHideMarksPreference(next);
          return next;
        });
      }, []);
      const openShortcutSettings = useCallback(() => {
        setPlacing(false);
        setCapturingShortcut(false);
        setShortcutOpen(true);
      }, []);
      const closeShortcutSettings = useCallback(() => {
        setShortcutOpen(false);
        setCapturingShortcut(false);
      }, []);
      const clearShortcut = useCallback(() => {
        writeCreateMarkShortcut(null);
        setCreateMarkShortcut(null);
        setCapturingShortcut(false);
        setShortcutOpen(false);
      }, []);

      useEffect(() => {
        if (!shortcutOpen) return undefined;
        const handlePointerDown = (event) => {
          const container = shortcutUiRef.current;
          if (container && event.target && typeof event.target === 'object' && container.contains(event.target)) return;
          closeShortcutSettings();
        };
        window.addEventListener('pointerdown', handlePointerDown, true);
        return () => window.removeEventListener('pointerdown', handlePointerDown, true);
      }, [closeShortcutSettings, shortcutOpen]);

      useEffect(() => {
        const handleKeyDown = (event) => {
          if (event.isComposing) return;
          if (capturingShortcut) {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              closeShortcutSettings();
              return;
            }
            if (event.key === 'Tab') {
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            if (SHORTCUT_MODIFIER_KEYS.has(event.key)) {
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            if (event.repeat) {
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            event.preventDefault();
            event.stopPropagation();
            if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
            const next = shortcutFromKeyEvent(event);
            writeCreateMarkShortcut(next);
            setCreateMarkShortcut(next);
            setCapturingShortcut(false);
            setShortcutOpen(false);
            return;
          }
          if (shortcutOpen) {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              closeShortcutSettings();
            }
            return;
          }
          if (!createMarkShortcut || event.defaultPrevented) return;
          if (isTypingTarget(event.target)) return;
          if (!shortcutMatches(event, createMarkShortcut)) return;
          const root = rootRef.current;
          if (!root || root.getClientRects().length === 0) return;
          if (busy !== null || pdfState.status !== 'ready') return;
          event.preventDefault();
          event.stopPropagation();
          if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
          if (event.repeat) return;
          togglePlacement();
        };
        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
      }, [
        busy,
        capturingShortcut,
        closeShortcutSettings,
        createMarkShortcut,
        pdfState.status,
        shortcutOpen,
        togglePlacement,
      ]);

      let pagesNode;
      if (pdfState.status === 'ready') {
        const pages = [];
        for (let number = 1; number <= pdfState.numPages; number += 1) {
          pages.push(h(PdfPageView, {
            key: number,
            pdf: pdfState.pdf,
            pageNumber: number,
            availableWidth,
            zoom,
            marks: marksByPage.get(number) || EMPTY_MARKS,
            ordinalById,
            selectedId,
            placing,
            hideMarks,
            onPlace: placeMarker,
            onSelect: selectMark,
            editingMark: selected && selected.page === number ? selected : null,
            busy,
            onSaveMark: saveMark,
            onRemoveMark: removeMark,
            onCloseComposer: closeComposer,
            audioTracks: audioTracksByPage.get(number) || EMPTY_TRACKS,
            playingAudioId: audioPlaying ? currentAudioId : null,
            onPlayAudio: handlePlayAudio,
            drawing: drawing && busy === null,
            inkStrokes: strokesByPage.get(number) || EMPTY_STROKES,
            inkColor: INK_COLOR,
            inkWidth: INK_WIDTH,
            onAddInkStroke: addInkStroke,
            t,
          }));
        }
        pagesNode = h('div', { className: 'pwa-pages' }, pages);
      } else if (pdfState.status === 'error') {
        pagesNode = h('div', { className: 'pwa-empty', role: 'alert' },
          h('p', { style: { margin: '0 0 10px' } }, t('loadFailed', { message: pdfState.error })),
          h('button', {
            type: 'button',
            className: 'pwa-btn',
            onClick: async () => {
              const refreshed = await reloadPdfBytes();
              if (!refreshed) setReloadAttempt((value) => value + 1);
            },
          }, t('retry')),
        );
      } else {
        pagesNode = h('div', { className: 'pwa-empty' }, data ? t('loadingPdf') : t('waitingPdf'));
      }

      const shortcutLabel = createMarkShortcut ? formatShortcut(createMarkShortcut) : '';
      const shortcutButtonTitle = createMarkShortcut
        ? t('shortcutAssignedTitle', { shortcut: shortcutLabel })
        : t('shortcutUnassignedTitle');
      const shortcutPopover = shortcutOpen ? h('div', {
        className: 'pwa-shortcut-pop',
        role: 'dialog',
        'aria-label': t('markShortcutTitle'),
        'data-capturing': capturingShortcut ? 'true' : undefined,
      },
      h('div', { className: 'pwa-shortcut-head' },
        h('span', { className: 'pwa-shortcut-title' }, t('markShortcutTitle')),
        h('button', {
          type: 'button',
          className: 'pwa-shortcut-close',
          title: t('close'),
          'aria-label': t('close'),
          onClick: closeShortcutSettings,
        }, h(CloseGlyph)),
      ),
      capturingShortcut
        ? h('div', { className: 'pwa-shortcut-prompt', role: 'status', 'aria-live': 'polite' }, t('shortcutPrompt'))
        : h('div', { className: 'pwa-shortcut-current' },
          h('span', { className: 'pwa-shortcut-current-label' }, t('shortcutCurrent')),
          createMarkShortcut
            ? h('kbd', { className: 'pwa-kbd' }, shortcutLabel)
            : h('span', { className: 'pwa-shortcut-none' }, t('shortcutNone')),
        ),
      h('p', { className: 'pwa-shortcut-hint' }, t('shortcutHint')),
      h('div', { className: 'pwa-shortcut-actions' },
        capturingShortcut
          ? h('button', {
            type: 'button',
            className: 'pwa-btn',
            autoFocus: true,
            onClick: closeShortcutSettings,
          }, t('shortcutCancel'))
          : h('button', {
            type: 'button',
            className: 'pwa-btn pwa-primary',
            autoFocus: true,
            onClick: () => setCapturingShortcut(true),
          }, t('shortcutChange')),
        h('button', {
          type: 'button',
          className: 'pwa-btn',
          disabled: !createMarkShortcut,
          onClick: clearShortcut,
        }, t('shortcutClear')),
      )) : null;

      return h('section', {
        ref: rootRef,
        className: 'pwa-root',
        'data-pdf-answers': true,
        'aria-label': t('viewerTitle'),
      },
      h('style', null, CSS),
      h('div', { className: 'pwa-toolbar' },
        h('div', { className: 'pwa-toolbar-main' },
          h('div', { className: 'pwa-mark-wrap', ref: shortcutUiRef },
            h('div', {
              className: 'pwa-mark-split',
              'data-placing': placing ? 'true' : undefined,
            },
            h('button', {
              type: 'button',
              className: 'pwa-mark-btn',
              'aria-pressed': placing,
              disabled: busy !== null || pdfState.status !== 'ready',
              onClick: () => {
                if (shortcutOpen) closeShortcutSettings();
                togglePlacement();
              },
            }, h(placing ? CloseGlyph : PlusGlyph), placing ? t('cancelPlacement') : t('addMark')),
            h('button', {
              type: 'button',
              className: 'pwa-keycap-btn',
              'aria-haspopup': 'dialog',
              'aria-expanded': shortcutOpen,
              'aria-label': shortcutButtonTitle,
              title: shortcutButtonTitle,
              onClick: shortcutOpen ? closeShortcutSettings : openShortcutSettings,
            }, h(KeyboardGlyph), createMarkShortcut
              ? h('kbd', { className: 'pwa-kbd' }, shortcutLabel)
              : h('kbd', { className: 'pwa-kbd' }, '—')),
            ),
            shortcutPopover,
          ),
          h('button', {
            type: 'button',
            className: 'pwa-btn pwa-primary',
            disabled: busy !== null || !sessionId,
            onClick: applyMarks,
          }, h(BakeGlyph), h('span', null, busy === 'apply' ? t('applying') : t('applyAll'))),
          h('button', {
            type: 'button',
            className: 'pwa-btn',
            'aria-pressed': drawing,
            disabled: busy !== null || pdfState.status !== 'ready',
            title: drawing ? t('drawDone') : t('draw'),
            onClick: toggleDrawing,
          }, h(PenGlyph), h('span', null, drawing ? t('drawDone') : t('draw'))),
          h('span', { className: 'pwa-toolbar-spacer' }),
          marks.length > 0 ? h('button', {
            type: 'button',
            className: 'pwa-icon-btn',
            'aria-pressed': hideMarks,
            title: hideMarks ? t('showMarksTitle') : t('hideMarksTitle'),
            'aria-label': hideMarks ? t('showMarks') : t('hideMarks'),
            onClick: toggleMarksVisibility,
          }, h(hideMarks ? EyeOffGlyph : EyeGlyph)) : null,
          (marks.length > 0 || hasBackup) ? h('button', {
            type: 'button',
            className: 'pwa-icon-btn',
            'data-danger': 'true',
            disabled: busy !== null || !sessionId,
            title: t('rollbackPdfTitle'),
            'aria-label': t('rollbackPdf'),
            onClick: () => setConfirmRestore(true),
          }, h(UndoGlyph)) : null,
          (marks.length > 0 || hasBackup) ? h('span', { className: 'pwa-toolbar-divider' }) : null,
          h('select', {
            className: 'pwa-select',
            value: String(zoom),
            'aria-label': t('zoomLabel'),
            onChange: (event) => setZoom(event.target.value === 'fit' ? 'fit' : Number(event.target.value)),
          },
          h('option', { value: 'fit' }, t('zoomFit')),
          ...ZOOM_OPTIONS.map((option) => h('option', { key: option, value: String(option) }, `${Math.round(option * 100)}%`))),
        ),
        drawing ? h('div', { className: 'pwa-drawbar' },
          h('div', { className: 'pwa-drawbar-info' },
            h(PenGlyph),
            h('span', null, t('drawHint')),
          ),
          h('button', {
            type: 'button',
            className: 'pwa-btn',
            disabled: busy !== null || strokes.length === 0,
            title: t('undoStroke'),
            onClick: undoInk,
          }, h(UndoGlyph), h('span', null, t('undoStroke'))),
          h('button', {
            type: 'button',
            className: 'pwa-btn pwa-primary',
            disabled: busy !== null || !sessionId,
            onClick: applyMarks,
          }, h(BakeGlyph), h('span', null, busy === 'apply' ? t('applying') : t('applyAll'))),
        ) : null,
        placing ? h('div', { className: 'pwa-prompt', role: 'status' },
          h(TargetGlyph),
          h('span', null, t('placingHint')),
        ) : null,
        error ? h('p', { className: 'pwa-error', role: 'alert' }, t('error', { message: error })) : null,
        notice && !error ? h('p', { className: 'pwa-hint' }, notice) : null,
        !placing && !drawing && !error && stateLoaded && marks.length === 0 ? h('p', { className: 'pwa-hint' }, t('noMarks')) : null,
        confirmRestore ? h('div', { className: 'pwa-confirm', role: 'group', 'aria-label': t('rollbackPdfConfirm') },
          h('p', { className: 'pwa-confirm-text' }, t('rollbackPdfConfirm')),
          h('button', {
            type: 'button',
            className: 'pwa-btn pwa-btn-danger',
            disabled: busy !== null,
            onClick: rollbackPdf,
          }, busy === 'rollback' ? t('rollbackWorking') : t('rollbackYes')),
          h('button', {
            type: 'button',
            className: 'pwa-btn',
            disabled: busy !== null,
            onClick: () => setConfirmRestore(false),
          }, t('rollbackNo')),
        ) : null,
      ),
      pagesNode,
      currentAudioTrack ? h(AudioPlayer, {
        key: currentAudioTrack.id,
        apiRef: audioPlayerApiRef,
        track: currentAudioTrack,
        sessionId,
        filePath,
        t,
        onChangePlaying: handleAudioPlayingChange,
        onClose: closeAudio,
        onPrev: () => playAdjacentAudio(-1),
        onNext: () => playAdjacentAudio(1),
        hasMultiple: audioMeta.tracks.length > 1,
      }) : null);
    }

    function PdfOpenGuideIcon(iconProps) {
      const requested = iconProps ? Number(iconProps.size) : NaN;
      const size = Number.isFinite(requested) && requested > 0 ? requested : 24;
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        xmlns: 'http://www.w3.org/2000/svg',
        'aria-hidden': true,
        focusable: 'false',
      },
      h('path', {
        d: 'M6.25 3.25h7.4l4.1 4.1v10.9a2.5 2.5 0 0 1-2.5 2.5h-9a2.5 2.5 0 0 1-2.5-2.5V5.75a2.5 2.5 0 0 1 2.5-2.5Z',
        stroke: '#A6B2C7',
        strokeWidth: 1.5,
        strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M13.65 3.45v4.2h4.2',
        stroke: '#A6B2C7',
        strokeWidth: 1.5,
        strokeLinejoin: 'round',
      }),
      h('circle', { cx: 16.6, cy: 16.6, r: 5.1, fill: '#E7A23C' }),
      h('path', {
        d: 'M14.1 16.6h5M16.6 14.1v5',
        stroke: '#1E1E1E',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
      }));
    }

    function OpenPdfPage(props) {
      const t = props.t || ((key, vars) => {
        let text = ru[key] || key;
        if (vars) for (const name of Object.keys(vars)) text = text.replace(`{${name}}`, String(vars[name]));
        return text;
      });
      const { tab } = props.useTabInfo();
      const sessionId = props.openSessionId || props.sessionId || '';
      const inputRef = useRef(null);
      const [pathValue, setPathValue] = useState('');
      const [error, setError] = useState(null);

      const openByPath = useCallback((rawPath) => {
        setError(null);
        const cleaned = String(rawPath || '').trim().replace(/^"|"$/g, '');
        if (cleaned === '') {
          setError(t('openNoPath'));
          return;
        }
        if (!sessionId || !tab || !tab.actions || typeof tab.actions.openResource !== 'function') {
          setError(t('openUnavailable'));
          return;
        }
        try {
          tab.actions.openResource(sessionFileAddressFor(sessionId, cleaned), { replaceTab: true });
        } catch (openError) {
          setError(String(openError && openError.message || openError));
        }
      }, [sessionId, tab, t]);

      const onFileChange = useCallback((event) => {
        const input = event.target;
        const file = input.files && input.files[0];
        try {
          input.value = '';
        } catch {}
        if (!file) return;
        setError(null);
        const hostPath = hostPathOfFile(file);
        if (hostPath === '') {
          setError(t('openNoHostPath'));
          return;
        }
        openByPath(hostPath);
      }, [openByPath, t]);

      useEffect(() => {
        const timer = setTimeout(() => {
          try {
            if (inputRef.current) inputRef.current.click();
          } catch {}
        }, 140);
        return () => clearTimeout(timer);
      }, []);

      const pickFile = useCallback(() => {
        setError(null);
        try {
          if (inputRef.current) inputRef.current.click();
        } catch (pickError) {
          setError(String(pickError && pickError.message || pickError));
        }
      }, []);

      const goBack = useCallback(() => {
        if (tab && tab.actions && typeof tab.actions.openTab === 'function') {
          try {
            tab.actions.openTab(GUIDE_KIND, { replaceTab: true });
          } catch {}
        }
      }, [tab]);

      return h('div', { className: 'pwa-open', 'data-pdf-answers-open': true },
        h('style', null, OPEN_CSS),
        h('div', { className: 'pwa-open-card' },
          h(PdfOpenGuideIcon, { size: 52 }),
          h('div', { className: 'pwa-open-title' }, t('openPageTitle')),
          h('p', { className: 'pwa-open-desc' }, t('openPageDescription')),
          h('input', {
            ref: inputRef,
            type: 'file',
            accept: '.pdf,application/pdf',
            onChange: onFileChange,
            style: { display: 'none' },
            tabIndex: -1,
            'aria-hidden': true,
          }),
          h('button', { type: 'button', className: 'pwa-open-pick', onClick: pickFile }, t('choosePdf')),
          h('div', { className: 'pwa-open-path-row' },
            h('input', {
              className: 'pwa-open-path',
              type: 'text',
              value: pathValue,
              spellCheck: false,
              placeholder: t('openPathPlaceholder'),
              'aria-label': t('openPathPlaceholder'),
              onChange: (event) => setPathValue(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter') openByPath(pathValue);
              },
            }),
            h('button', {
              type: 'button',
              className: 'pwa-open-path-btn',
              disabled: pathValue.trim() === '',
              onClick: () => openByPath(pathValue),
            }, t('openPathButton')),
          ),
          error ? h('p', { className: 'pwa-open-error', role: 'alert' }, error) : null,
          h('button', { type: 'button', className: 'pwa-open-back', onClick: goBack }, t('backToGuide')),
        ),
      );
    }

    return {
      inject: ['slots', 'locale', 'documentPreviews', 'remote', 'remote.workspaceFiles', 'sidebarRightTabs'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, ru }), 'pdf-answers: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.effect(() => ctx.documentPreviews.register({
          id: PREVIEW_ID,
          extensions: ['pdf'],
          binaryExtensions: ['pdf'],
          priority: 'extension',
          title: () => t('viewerTitle'),
          loading: 'bytes-complete',
          wrap: false,
        }), 'pdf-answers: preview metadata');
        ctx.effect(() => ctx.slots.inject('sidebar.right.tab.document', () => ctx.slots.register({
          name: 'sidebar.right.tab.document',
          key: PREVIEW_ID,
          locale: NS,
          inject: () => ({
            readPdfBytes: async (sessionId, filePath) => {
              const result = await ctx.remote.workspaceFiles.readBytes(sessionId, filePath, {}, new AbortController().signal);
              return result && result.data instanceof Uint8Array ? result.data : result;
            },
          }),
        }, PdfAnswersBody)), 'pdf-answers: document body');
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: OPEN_TYPE_ID,
          locale: NS,
          inject: (sessionId) => ({ openSessionId: sessionId }),
        }, OpenPdfPage)), 'pdf-answers: open PDF page');
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: OPEN_TYPE_ID,
          kind: OPEN_KIND,
          priority: 'extension',
          title: () => t('openTabTitle'),
          guide: [{
            id: 'open',
            order: 15,
            title: () => t('openGuideTitle'),
            description: () => t('openGuideDescription'),
            icon: PdfOpenGuideIcon,
          }],
        }), 'pdf-answers: open PDF type');
      },
    };
  },
});
