window.__ModuleLoader__.load({
  id: '@local/pawwork-pdf-teacher',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useMemo, useRef, useState } = React;

    const NS = 'pdfTeacher';
    const API_PREFIX = '/pdf-teacher';
    const TAB_TYPE_ID = '@local/pawwork-pdf-teacher/check';
    const TAB_KIND = 'pdf-teacher-check';
    const GUIDE_KIND = 'guide';
    const FILE_ADDRESS_PREFIX = 'dsh-resource://file/session/';
    const LAST_PATH_KEY = 'pawwork.pdf-teacher.lastPath.v1';
    const EMPTY_MARKS = [];
    const EMPTY_ANSWERS = [];

    const en = {
      tabTitle: 'PDF Check',
      guideTitle: 'Check PDF',
      guideDescription: 'Check filled PDF answers, record teacher verdicts, and build a separate checked PDF.',
      openTitle: 'Select a filled PDF',
      openDescription: 'Choose a workbook that was filled in the PDF Answers panel. Answers and teacher marks will appear here.',
      emptyHint: 'Ask the AI to check the answers after selecting the PDF.',
      choosePdf: 'Choose PDF…',
      pathPlaceholder: 'Enter the full path to the PDF',
      connect: 'Open review',
      noPath: 'Enter the path to a PDF first.',
      noHostPath: "Could not read the selected file's path. Paste the full path below instead.",
      sessionUnavailable: 'Session is unavailable. Reopen the tab.',
      openUnavailable: 'Opening files is unavailable in this window.',
      loading: 'Loading review…',
      loadError: 'Could not load the review: {message}',
      paneTitle: 'PDF Check',
      changePdf: 'Change PDF',
      refresh: 'Refresh',
      pagesCount: 'Pages: {count}',
      answersCount: 'Answers',
      checkedCount: 'Checked',
      errorsCount: 'Errors',
      partialCount: 'Partial',
      uncheckedCount: 'Unchecked',
      freeMarksCount: 'Free remarks',
      marksTitle: 'Teacher marks',
      noMarks: 'There are no teacher marks yet. Ask the AI to check the answers.',
      noErrors: 'No active errors.',
      pageHeading: 'Page {page}',
      answerLabel: 'Answer',
      emptyAnswer: '(empty)',
      correctionLabel: 'Correction',
      commentLabel: 'Comment',
      freeMarkLabel: 'Free remark',
      checkedTextLabel: 'Checked text',
      notApplied: 'Not baked into the PDF',
      staleNote: 'The answer changed after checking; this verdict will not be baked until it is checked again.',
      verdictCorrect: 'Correct',
      verdictWrong: 'Wrong',
      verdictPartial: 'Partial',
      verdictMissing: 'Missing',
      verdictUnknown: "Couldn't check",
      statusActive: 'Active',
      statusStale: 'Stale',
      statusResolved: 'Resolved',
      apply: 'Build checked PDF',
      applying: 'Building…',
      openChecked: 'Open checked PDF',
      clear: 'Clear review',
      clearConfirm: 'Delete all teacher marks? Generated checked PDF and report stay on disk.',
      clearYes: 'Clear',
      clearWorking: 'Clearing…',
      cancel: 'Cancel',
      onlyErrors: 'Show only errors',
      showCorrectMarks: 'Green checkmarks',
      checkedMissing: 'No checked PDF yet.',
      checkedUpToDate: 'Checked PDF is up to date.',
      checkedOutdated: 'Checked PDF is outdated — build it again.',
      noAnswersSidecar: 'This PDF has no answers sidecar (.answers.json).',
      pathLabel: 'PDF',
    };

    const ru = {
      tabTitle: 'Проверка PDF',
      guideTitle: 'Проверка PDF',
      guideDescription: 'Проверка заполненных PDF: вердикты, исправления и отдельный проверенный PDF.',
      openTitle: 'Выберите заполненный PDF',
      openDescription: 'Выберите тетрадь, заполненную в панели «PDF-ответы». Здесь появятся ответы и учительские отметки.',
      emptyHint: 'После выбора PDF попросите ИИ проверить ответы.',
      choosePdf: 'Выбрать PDF…',
      pathPlaceholder: 'Введите полный путь к PDF',
      connect: 'Открыть проверку',
      noPath: 'Сначала укажите путь к PDF.',
      noHostPath: 'Не удалось определить путь выбранного файла. Вставьте полный путь ниже.',
      sessionUnavailable: 'Сессия недоступна. Переоткройте вкладку.',
      openUnavailable: 'Открытие файлов недоступно в этом окне.',
      loading: 'Загружаю проверку…',
      loadError: 'Не удалось загрузить проверку: {message}',
      paneTitle: 'Проверка PDF',
      changePdf: 'Сменить PDF',
      refresh: 'Обновить',
      pagesCount: 'Страниц: {count}',
      answersCount: 'Ответов',
      checkedCount: 'Проверено',
      errorsCount: 'Ошибок',
      partialCount: 'Частичных',
      uncheckedCount: 'Не проверено',
      freeMarksCount: 'Свободных замечаний',
      marksTitle: 'Учительские отметки',
      noMarks: 'Учительских отметок пока нет. Попросите ИИ проверить ответы.',
      noErrors: 'Активных ошибок нет.',
      pageHeading: 'Страница {page}',
      answerLabel: 'Ответ',
      emptyAnswer: '(пусто)',
      correctionLabel: 'Исправление',
      commentLabel: 'Пояснение',
      freeMarkLabel: 'Свободное замечание',
      checkedTextLabel: 'Проверялся текст',
      notApplied: 'Не вшито в PDF',
      staleNote: 'Ответ изменился после проверки; вердикт не будет вшит, пока его не перепроверят.',
      verdictCorrect: 'Верно',
      verdictWrong: 'Неверно',
      verdictPartial: 'Частично',
      verdictMissing: 'Не заполнено',
      verdictUnknown: 'Не удалось проверить',
      statusActive: 'Активно',
      statusStale: 'Устарело',
      statusResolved: 'Снято',
      apply: 'Собрать проверенный PDF',
      applying: 'Собираю…',
      openChecked: 'Открыть проверенный PDF',
      clear: 'Очистить проверку',
      clearConfirm: 'Удалить все учительские отметки? Проверенный PDF и отчёт на диске останутся.',
      clearYes: 'Очистить',
      clearWorking: 'Очищаю…',
      cancel: 'Отмена',
      onlyErrors: 'Показать только ошибки',
      showCorrectMarks: 'Зелёные галочки',
      checkedMissing: 'Проверенный PDF ещё не собран.',
      checkedUpToDate: 'Проверенный PDF актуален.',
      checkedOutdated: 'Проверенный PDF устарел — пересоберите.',
      noAnswersSidecar: 'У этого PDF нет файла ответов (.answers.json).',
      pathLabel: 'PDF',
    };

    function requestJson(url, options) {
      return fetch(url, options).then(async (response) => {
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
      });
    }

    function stateUrl(sessionId, filePath) {
      return `${API_PREFIX}/state?sessionId=${encodeURIComponent(sessionId)}&path=${encodeURIComponent(filePath)}`;
    }

    function postJson(url, body) {
      return requestJson(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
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

    function readLastPath() {
      try {
        const value = window.localStorage.getItem(LAST_PATH_KEY);
        return typeof value === 'string' ? value : '';
      } catch {
        return '';
      }
    }

    function writeLastPath(value) {
      try {
        if (value) window.localStorage.setItem(LAST_PATH_KEY, value);
        else window.localStorage.removeItem(LAST_PATH_KEY);
      } catch {}
    }

    function baseName(filePath) {
      const normalized = String(filePath || '').replace(/\\/g, '/');
      const parts = normalized.split('/');
      return parts[parts.length - 1] || normalized;
    }

    function clampSize(value, fallback = 18) {
      const number = Number(value);
      return Number.isFinite(number) && number > 0 ? number : fallback;
    }

    function TeacherIcon(iconProps) {
      const size = clampSize(iconProps && iconProps.size, 20);
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        xmlns: 'http://www.w3.org/2000/svg',
        className: iconProps && iconProps.className ? iconProps.className : undefined,
        'aria-hidden': true,
        focusable: 'false',
      },
      h('path', {
        d: 'M6.5 3.5h8l3.5 3.5v13.5h-11.5a1.5 1.5 0 0 1-1.5-1.5V5a1.5 1.5 0 0 1 1.5-1.5Z',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M14.5 3.8V7.2h3.3',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M7.2 16.4l2.1 2.1 4.2-4.4',
        stroke: 'var(--dsw-alias-state-success-primary)',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
      h('circle', { cx: 17.4, cy: 17.4, r: 4.2, fill: 'var(--dsw-alias-state-error-primary)' }),
      h('path', {
        d: 'M15.9 15.9l3 3M18.9 15.9l-3 3',
        stroke: 'var(--dsw-alias-bg-overlay)',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
      }));
    }

    function CheckIcon(iconProps) {
      const size = clampSize(iconProps && iconProps.size, 15);
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M3.2 8.4l3.1 3.2 6.5-6.8', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }));
    }

    function OpenIcon(iconProps) {
      const size = clampSize(iconProps && iconProps.size, 15);
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M9.2 2.2h4.6v4.6M13.6 2.4L7.6 8.4M11.2 9.1v3.7a1 1 0 0 1-1 1H3.1a1 1 0 0 1-1-1V5.7a1 1 0 0 1 1-1h3.6', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }));
    }

    function RefreshIcon(iconProps) {
      const size = clampSize(iconProps && iconProps.size, 15);
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M13 6.2A5.1 5.1 0 1 0 13.2 9M13.2 2.6v3.8H9.4', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }));
    }

    const CSS = `
.pta-root{box-sizing:border-box;width:100%;height:100%;min-height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family,system-ui,-apple-system,"Segoe UI",sans-serif);font-size:12px;line-height:1.45}
.pta-scroll{box-sizing:border-box;flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:10px;padding:14px}
.pta-chooser-wrap{align-items:center;justify-content:center;text-align:center}
.pta-chooser{display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:420px;padding:22px 18px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.pta-chooser-icon{color:var(--dsw-alias-label-secondary)}
.pta-chooser h2{margin:0;font-size:16px;line-height:1.25;font-weight:650}
.pta-chooser p{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.45;max-width:340px}
.pta-path-row{display:flex;gap:6px;width:100%;min-width:0}
.pta-input{box-sizing:border-box;flex:1 1 auto;min-width:0;height:30px;padding:0 9px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;outline:none}
.pta-input:focus{border-color:var(--dsw-alias-brand-primary)}
.pta-input::placeholder{color:var(--dsw-alias-label-secondary)}
.pta-head{display:flex;flex-direction:column;gap:4px;min-width:0}
.pta-title-row{display:flex;align-items:center;gap:8px;min-width:0}
.pta-title-icon{flex:none;color:var(--dsw-alias-brand-primary)}
.pta-title{flex:1 1 auto;min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;line-height:1.3;font-weight:650;letter-spacing:-0.01em}
.pta-head-tools{display:inline-flex;align-items:center;gap:4px;flex:none}
.pta-path{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.35;overflow-wrap:anywhere}
.pta-meta{display:flex;flex-wrap:wrap;align-items:center;gap:5px 12px;color:var(--dsw-alias-label-secondary);font-size:11px}
.pta-chips{display:flex;flex-wrap:wrap;gap:6px}
.pta-chip{display:inline-flex;align-items:baseline;gap:5px;padding:4px 8px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.2;white-space:nowrap}
.pta-chip strong{color:var(--dsw-alias-label-primary);font-size:12px;font-weight:650}
.pta-chip[data-tone="error"]{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.pta-chip[data-tone="error"] strong{color:var(--dsw-alias-state-error-primary)}
.pta-chip[data-tone="warn"]{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.pta-chip[data-tone="warn"] strong{color:var(--dsw-alias-state-warn-primary)}
.pta-chip[data-tone="success"]{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary)}
.pta-chip[data-tone="success"] strong{color:var(--dsw-alias-state-success-primary)}
.pta-actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.pta-controls{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px}
.pta-controls-spacer{flex:1 1 auto;min-width:8px}
.pta-btn{box-sizing:border-box;height:28px;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap;transition:background-color .12s ease,border-color .12s ease,color .12s ease}
.pta-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-brand-primary)}
.pta-btn:focus-visible,.pta-icon-btn:focus-visible,.pta-toggle input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.pta-btn:disabled,.pta-icon-btn:disabled{opacity:.45;cursor:default}
.pta-btn[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2)}
.pta-btn-primary{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}
.pta-btn-primary svg{color:var(--dsw-alias-brand-primary)}
.pta-btn-danger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.pta-btn-danger:hover:not(:disabled){border-color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-bg-layer-2)}
.pta-icon-btn{box-sizing:border-box;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0.5px solid var(--dsw-alias-border-l1);border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.pta-icon-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pta-toggle{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.2;cursor:pointer;user-select:none}
.pta-toggle input{width:14px;height:14px;margin:0;accent-color:var(--dsw-alias-brand-primary)}
.pta-error,.pta-notice,.pta-hint,.pta-warn{border-radius:8px;padding:8px 10px;font-size:12px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}
.pta-error{border:0.5px solid var(--dsw-alias-state-error-primary);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-state-error-primary)}
.pta-notice{border:0.5px solid var(--dsw-alias-brand-primary);border-left:2px solid var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.pta-warn{border:0.5px solid var(--dsw-alias-state-warn-primary);border-left:2px solid var(--dsw-alias-state-warn-primary);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-state-warn-primary)}
.pta-hint{margin:0;padding:0 2px;color:var(--dsw-alias-label-secondary)}
.pta-marks-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:2px}
.pta-marks-head h3{margin:0;font-size:13px;font-weight:650}
.pta-marks-head span{color:var(--dsw-alias-label-secondary);font-size:11px}
.pta-groups{display:flex;flex-direction:column;gap:10px}
.pta-group{display:flex;flex-direction:column;gap:6px}
.pta-page-title{display:flex;align-items:center;gap:8px;margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:650;letter-spacing:.04em;text-transform:uppercase}
.pta-page-title::after{content:"";flex:1 1 auto;height:0.5px;background:var(--dsw-alias-border-l1)}
.pta-cards{display:flex;flex-direction:column;gap:6px}
.pta-card{display:flex;flex-direction:column;gap:5px;box-sizing:border-box;padding:8px 10px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0}
.pta-card[data-status="stale"]{border-color:var(--dsw-alias-state-warn-primary)}
.pta-card[data-status="resolved"]{opacity:.7}
.pta-card-top{display:flex;flex-wrap:wrap;align-items:center;gap:5px 7px;min-width:0}
.pta-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:650;line-height:1.2;white-space:nowrap}
.pta-badge[data-verdict="correct"]{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary)}
.pta-badge[data-verdict="wrong"]{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.pta-badge[data-verdict="partial"]{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.pta-badge[data-verdict="missing"],.pta-badge[data-verdict="unknown"]{color:var(--dsw-alias-state-idle-primary);border-color:var(--dsw-alias-border-l2)}
.pta-card[data-status="stale"] .pta-badge,.pta-card[data-status="resolved"] .pta-badge{color:var(--dsw-alias-label-secondary);border-color:var(--dsw-alias-border-l2)}
.pta-status{display:inline-flex;align-items:center;padding:2px 6px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:999px;color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.2}
.pta-card[data-status="stale"] .pta-status{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}
.pta-card[data-status="resolved"] .pta-status{color:var(--dsw-alias-label-secondary)}
.pta-anchor-tag{color:var(--dsw-alias-label-secondary);font-size:11px}
.pta-field{display:flex;flex-direction:column;gap:2px;min-width:0}
.pta-label{color:var(--dsw-alias-label-secondary);font-size:10.5px;font-weight:600;letter-spacing:.02em}
.pta-value{margin:0;color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}
.pta-value-correction{color:var(--dsw-alias-state-error-primary)}
.pta-card[data-verdict="partial"] .pta-value-correction{color:var(--dsw-alias-state-warn-primary)}
.pta-value-comment{color:var(--dsw-alias-label-secondary)}
.pta-meta-line{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;color:var(--dsw-alias-label-secondary);font-size:11px}
.pta-warning{color:var(--dsw-alias-state-warn-primary);font-size:11px}
.pta-stale-copy{color:var(--dsw-alias-state-warn-primary);font-size:11px;line-height:1.4}
.pta-confirm{display:flex;flex-direction:column;gap:8px;padding:9px 10px;border:0.5px solid var(--dsw-alias-state-error-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}
.pta-confirm p{margin:0;font-size:12px;line-height:1.45}
.pta-confirm-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}
.pta-loading{display:flex;align-items:center;justify-content:center;min-height:160px;color:var(--dsw-alias-label-secondary);font-size:12px}
.pta-spinner{width:15px;height:15px;margin-right:8px;border:1.5px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:pta-spin 0.8s linear infinite}
@keyframes pta-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.pta-spinner{animation:none}}
`;

    function TeacherMarkCard(props) {
      const { mark, answer, t } = props;
      const isFree = mark.anchor && mark.anchor.kind === 'free';
      const glyphs = { correct: '✓', wrong: '✕', partial: '≈', missing: '?', unknown: '?' };
      const verdictKeys = {
        correct: 'verdictCorrect',
        wrong: 'verdictWrong',
        partial: 'verdictPartial',
        missing: 'verdictMissing',
        unknown: 'verdictUnknown',
      };
      const statusKeys = { active: 'statusActive', stale: 'statusStale', resolved: 'statusResolved' };
      const verdictLabel = t(verdictKeys[mark.verdict] || 'verdictUnknown');
      const statusLabel = t(statusKeys[mark.status] || 'statusActive');
      const currentAnswer = answer ? answer.answer : (typeof mark.answerSnapshot === 'string' ? mark.answerSnapshot : '');
      const checkedText = typeof mark.answerSnapshot === 'string' ? mark.answerSnapshot : '';
      const staleWithDifferentAnswer = mark.status === 'stale' && answer && currentAnswer !== checkedText;
      const showNotApplied = Boolean(answer && answer.answer !== '' && !answer.applied);

      return h('div', {
        className: 'pta-card',
        'data-verdict': mark.verdict,
        'data-status': mark.status,
        'data-anchor': isFree ? 'free' : 'answer',
      },
      h('div', { className: 'pta-card-top' },
        h('span', { className: 'pta-badge', 'data-verdict': mark.verdict },
          h('span', { 'aria-hidden': true }, glyphs[mark.verdict] || '?'),
          h('span', null, verdictLabel),
        ),
        h('span', { className: 'pta-status' }, statusLabel),
        isFree ? h('span', { className: 'pta-anchor-tag' }, t('freeMarkLabel')) : null,
      ),
      !isFree
        ? h('div', { className: 'pta-field' },
          h('span', { className: 'pta-label' }, t('answerLabel')),
          h('p', { className: 'pta-value' }, currentAnswer === '' ? t('emptyAnswer') : currentAnswer),
          showNotApplied ? h('span', { className: 'pta-warning' }, t('notApplied')) : null,
        )
        : null,
      staleWithDifferentAnswer
        ? h('div', { className: 'pta-field' },
          h('span', { className: 'pta-label' }, t('checkedTextLabel')),
          h('p', { className: 'pta-value' }, checkedText === '' ? t('emptyAnswer') : checkedText),
        )
        : null,
      mark.correction
        ? h('div', { className: 'pta-field' },
          h('span', { className: 'pta-label' }, t('correctionLabel')),
          h('p', { className: 'pta-value pta-value-correction' }, mark.correction),
        )
        : null,
      mark.comment
        ? h('div', { className: 'pta-field' },
          h('span', { className: 'pta-label' }, t('commentLabel')),
          h('p', { className: 'pta-value pta-value-comment' }, mark.comment),
        )
        : null,
      mark.status === 'stale'
        ? h('div', { className: 'pta-stale-copy' }, t('staleNote'))
        : null);
    }

    function TeacherPane(props) {
      const t = useCallback((key, vars) => {
        const base = typeof props.t === 'function' ? props.t : ((name) => ru[name] || name);
        let text = base(key, vars);
        if (typeof text !== 'string') text = ru[key] || key;
        if (typeof text === 'string' && text === key && ru[key]) text = ru[key];
        if (vars) {
          for (const name of Object.keys(vars)) {
            text = String(text).split(`{${name}}`).join(String(vars[name]));
          }
        }
        return String(text);
      }, [props.t]);

      const tabInfo = typeof props.useTabInfo === 'function' ? props.useTabInfo() : null;
      const tab = tabInfo && tabInfo.tab ? tabInfo.tab : null;
      const sessionId = props.openSessionId || props.sessionId || '';
      const initialPath = useMemo(() => readLastPath(), []);
      const inputRef = useRef(null);

      const [selectedPath, setSelectedPath] = useState(initialPath);
      const [pathValue, setPathValue] = useState(initialPath);
      const [state, setState] = useState(null);
      const [loading, setLoading] = useState(Boolean(initialPath && sessionId));
      const [busy, setBusy] = useState(null);
      const [loadError, setLoadError] = useState(null);
      const [actionError, setActionError] = useState(null);
      const [notice, setNotice] = useState(null);
      const [onlyErrors, setOnlyErrors] = useState(false);
      const [confirmClear, setConfirmClear] = useState(false);
      const [reloadTick, setReloadTick] = useState(0);

      useEffect(() => {
        if (!sessionId || !selectedPath) {
          setLoading(false);
          setLoadError(selectedPath && !sessionId ? 'sessionUnavailable' : null);
          return undefined;
        }
        let alive = true;
        let inFlight = false;
        const load = async () => {
          if (inFlight) return;
          inFlight = true;
          try {
            const result = await requestJson(stateUrl(sessionId, selectedPath));
            if (!alive) return;
            setState(result);
            setLoadError(null);
          } catch (error) {
            if (alive) setLoadError(String(error && error.message ? error.message : error));
          } finally {
            inFlight = false;
            if (alive) setLoading(false);
          }
        };
        load();
        const timer = setInterval(load, 2500);
        return () => {
          alive = false;
          clearInterval(timer);
        };
      }, [sessionId, selectedPath, reloadTick]);

      const answers = state && Array.isArray(state.answers) ? state.answers : EMPTY_ANSWERS;
      const marks = state && Array.isArray(state.marks) ? state.marks : EMPTY_MARKS;
      const answersById = useMemo(() => new Map(answers.map((answer) => [answer.id, answer])), [answers]);
      const visibleMarks = useMemo(() => {
        if (!onlyErrors) return marks;
        return marks.filter((mark) => mark.status === 'active' && (mark.verdict === 'wrong' || mark.verdict === 'missing'));
      }, [marks, onlyErrors]);
      const groups = useMemo(() => {
        const byPage = new Map();
        for (const mark of visibleMarks) {
          if (!byPage.has(mark.page)) byPage.set(mark.page, []);
          byPage.get(mark.page).push(mark);
        }
        return [...byPage.entries()]
          .sort((left, right) => left[0] - right[0])
          .map(([page, pageMarks]) => ({ page, marks: pageMarks }));
      }, [visibleMarks]);

      const connectByPath = useCallback((rawPath) => {
        const cleaned = String(rawPath || '').trim().replace(/^"|"$/g, '');
        if (cleaned === '') {
          setActionError(t('noPath'));
          return;
        }
        if (!sessionId) {
          setActionError(t('sessionUnavailable'));
          return;
        }
        setActionError(null);
        setNotice(null);
        setLoadError(null);
        setOnlyErrors(false);
        setConfirmClear(false);
        setSelectedPath(cleaned);
        setPathValue(cleaned);
        setState(null);
        setLoading(true);
        writeLastPath(cleaned);
        setReloadTick((value) => value + 1);
      }, [sessionId, t]);

      const chooseFile = useCallback(() => {
        setActionError(null);
        try {
          if (inputRef.current) inputRef.current.click();
        } catch (error) {
          setActionError(String(error && error.message ? error.message : error));
        }
      }, []);

      const onFileChange = useCallback((event) => {
        const input = event.target;
        const file = input.files && input.files[0];
        try {
          input.value = '';
        } catch {}
        if (!file) return;
        setActionError(null);
        const hostPath = hostPathOfFile(file);
        if (hostPath === '') {
          setActionError(t('noHostPath'));
          return;
        }
        connectByPath(hostPath);
      }, [connectByPath, t]);

      const changePdf = useCallback(() => {
        if (busy !== null) return;
        setSelectedPath('');
        setPathValue('');
        setState(null);
        setLoadError(null);
        setActionError(null);
        setNotice(null);
        setOnlyErrors(false);
        setConfirmClear(false);
        setLoading(false);
        writeLastPath('');
      }, [busy]);

      const refresh = useCallback(() => {
        setReloadTick((value) => value + 1);
      }, []);

      const applyChecked = useCallback(async () => {
        if (!sessionId || !selectedPath || busy !== null) return;
        setBusy('apply');
        setActionError(null);
        setNotice(null);
        try {
          const result = await postJson(`${API_PREFIX}/apply`, { sessionId, path: selectedPath });
          setNotice(typeof result.message === 'string' ? result.message : t('checkedUpToDate'));
          setReloadTick((value) => value + 1);
        } catch (error) {
          setActionError(String(error && error.message ? error.message : error));
        } finally {
          setBusy(null);
        }
      }, [busy, selectedPath, sessionId, t]);

      const clearAll = useCallback(async () => {
        if (!sessionId || !selectedPath || busy !== null) return;
        setBusy('clear');
        setActionError(null);
        setNotice(null);
        try {
          const result = await postJson(`${API_PREFIX}/clear`, { sessionId, path: selectedPath, all: true });
          setNotice(typeof result.message === 'string' ? result.message : '');
          setConfirmClear(false);
          setReloadTick((value) => value + 1);
        } catch (error) {
          setActionError(String(error && error.message ? error.message : error));
        } finally {
          setBusy(null);
        }
      }, [busy, selectedPath, sessionId]);

      const toggleCorrectMarks = useCallback(async (nextValue) => {
        if (!sessionId || !selectedPath || busy !== null) return;
        setBusy('settings');
        setActionError(null);
        setNotice(null);
        try {
          const result = await postJson(`${API_PREFIX}/settings`, {
            sessionId,
            path: selectedPath,
            showCorrectMarks: nextValue,
          });
          setNotice(typeof result.message === 'string' ? result.message : '');
          setReloadTick((value) => value + 1);
        } catch (error) {
          setActionError(String(error && error.message ? error.message : error));
        } finally {
          setBusy(null);
        }
      }, [busy, selectedPath, sessionId]);

      const openChecked = useCallback(() => {
        setActionError(null);
        if (!state || !state.checkedPath || !state.checkedExists) {
          setActionError(t('checkedMissing'));
          return;
        }
        if (!tab || !tab.actions || typeof tab.actions.openResource !== 'function') {
          setActionError(t('openUnavailable'));
          return;
        }
        try {
          tab.actions.openResource(sessionFileAddressFor(sessionId, state.checkedPath), { replaceTab: false });
        } catch (error) {
          setActionError(String(error && error.message ? error.message : error));
        }
      }, [sessionId, state, t, tab]);

      const errorText = actionError || (loadError
        ? (loadError === 'sessionUnavailable' ? t('sessionUnavailable') : t('loadError', { message: loadError }))
        : '');

      return h('div', { className: 'pta-root', 'data-pdf-teacher': true },
        h('style', null, CSS),
        h('input', {
          ref: inputRef,
          type: 'file',
          accept: '.pdf,application/pdf',
          onChange: onFileChange,
          style: { display: 'none' },
          tabIndex: -1,
          'aria-hidden': true,
        }),
        !state && loading
          ? h('div', { className: 'pta-scroll' },
            h('div', { className: 'pta-loading', role: 'status' },
              h('span', { className: 'pta-spinner', 'aria-hidden': true }),
              t('loading'),
            ),
          )
          : !state
            ? h('div', { className: 'pta-scroll pta-chooser-wrap' },
              h('div', { className: 'pta-chooser' },
                h(TeacherIcon, { size: 52, className: 'pta-chooser-icon' }),
                h('h2', null, t('openTitle')),
                h('p', null, t('openDescription')),
                errorText ? h('p', { className: 'pta-error', role: 'alert' }, errorText) : null,
                h('button', { type: 'button', className: 'pta-btn', onClick: chooseFile }, t('choosePdf')),
                h('div', { className: 'pta-path-row' },
                  h('input', {
                    className: 'pta-input',
                    type: 'text',
                    value: pathValue,
                    spellCheck: false,
                    placeholder: t('pathPlaceholder'),
                    'aria-label': t('pathPlaceholder'),
                    onChange: (event) => setPathValue(event.target.value),
                    onKeyDown: (event) => {
                      if (event.key === 'Enter') connectByPath(pathValue);
                    },
                  }),
                  h('button', {
                    type: 'button',
                    className: 'pta-btn pta-btn-primary',
                    disabled: pathValue.trim() === '',
                    onClick: () => connectByPath(pathValue),
                  }, t('connect')),
                ),
                h('p', { className: 'pta-hint' }, t('emptyHint')),
              ),
            )
            : h('div', { className: 'pta-scroll' },
              h('div', { className: 'pta-head' },
                h('div', { className: 'pta-title-row' },
                  h(TeacherIcon, { size: 19, className: 'pta-title-icon' }),
                  h('h2', { className: 'pta-title', title: state.path }, baseName(state.path)),
                  h('span', { className: 'pta-head-tools' },
                    h('button', {
                      type: 'button',
                      className: 'pta-icon-btn',
                      title: t('refresh'),
                      'aria-label': t('refresh'),
                      onClick: refresh,
                    }, h(RefreshIcon)),
                    h('button', {
                      type: 'button',
                      className: 'pta-btn',
                      onClick: changePdf,
                      disabled: busy !== null,
                    }, t('changePdf')),
                  ),
                ),
                h('p', { className: 'pta-path', title: state.path }, state.path),
                h('div', { className: 'pta-meta' },
                  h('span', null, t('pagesCount', { count: state.pageCount })),
                  state.answersExists === false ? h('span', { className: 'pta-warning' }, t('noAnswersSidecar')) : null,
                ),
              ),
              h('div', { className: 'pta-chips' },
                h('span', { className: 'pta-chip' }, h('span', null, t('answersCount')), h('strong', null, String(state.stats ? state.stats.answers : 0))),
                h('span', { className: 'pta-chip' }, h('span', null, t('checkedCount')), h('strong', null, String(state.stats ? state.stats.checked : 0))),
                h('span', { className: 'pta-chip', 'data-tone': 'error' }, h('span', null, t('errorsCount')), h('strong', null, String(state.stats ? state.stats.errors : 0))),
                h('span', { className: 'pta-chip', 'data-tone': 'warn' }, h('span', null, t('partialCount')), h('strong', null, String(state.stats ? state.stats.partial : 0))),
                h('span', { className: 'pta-chip' }, h('span', null, t('uncheckedCount')), h('strong', null, String(state.stats ? state.stats.unchecked : 0))),
                state.stats && state.stats.freeActive > 0
                  ? h('span', { className: 'pta-chip' }, h('span', null, t('freeMarksCount')), h('strong', null, String(state.stats.freeActive)))
                  : null,
              ),
              h('div', { className: 'pta-actions' },
                h('button', {
                  type: 'button',
                  className: 'pta-btn pta-btn-primary',
                  disabled: busy !== null || !state.stats || state.stats.activeMarks === 0,
                  onClick: applyChecked,
                }, h(CheckIcon), h('span', null, busy === 'apply' ? t('applying') : t('apply'))),
                h('button', {
                  type: 'button',
                  className: 'pta-btn',
                  disabled: busy !== null || !state.checkedExists,
                  title: state.checkedPath || '',
                  onClick: openChecked,
                }, h(OpenIcon), h('span', null, t('openChecked'))),
              ),
              h('p', { className: 'pta-hint' },
                state.checkedExists
                  ? (state.checkedOutdated ? t('checkedOutdated') : t('checkedUpToDate'))
                  : t('checkedMissing'),
              ),
              h('div', { className: 'pta-controls' },
                h('button', {
                  type: 'button',
                  className: 'pta-btn',
                  'aria-pressed': onlyErrors,
                  onClick: () => setOnlyErrors((value) => !value),
                }, t('onlyErrors')),
                h('label', { className: 'pta-toggle' },
                  h('input', {
                    type: 'checkbox',
                    checked: Boolean(state.settings && state.settings.showCorrectMarks),
                    disabled: busy !== null,
                    onChange: (event) => toggleCorrectMarks(event.target.checked),
                  }),
                  h('span', null, t('showCorrectMarks')),
                ),
                h('span', { className: 'pta-controls-spacer' }),
                h('button', {
                  type: 'button',
                  className: 'pta-btn pta-btn-danger',
                  disabled: busy !== null || marks.length === 0,
                  onClick: () => setConfirmClear(true),
                }, t('clear')),
              ),
              confirmClear
                ? h('div', { className: 'pta-confirm', role: 'group' },
                  h('p', null, t('clearConfirm')),
                  h('div', { className: 'pta-confirm-actions' },
                    h('button', {
                      type: 'button',
                      className: 'pta-btn pta-btn-danger',
                      disabled: busy !== null,
                      onClick: clearAll,
                    }, busy === 'clear' ? t('clearWorking') : t('clearYes')),
                    h('button', {
                      type: 'button',
                      className: 'pta-btn',
                      disabled: busy !== null,
                      onClick: () => setConfirmClear(false),
                    }, t('cancel')),
                  ),
                )
                : null,
              errorText ? h('div', { className: 'pta-error', role: 'alert' }, errorText) : null,
              notice ? h('div', { className: 'pta-notice' }, notice) : null,
              h('div', { className: 'pta-marks-head' },
                h('h3', null, t('marksTitle')),
                h('span', null, `${visibleMarks.length} / ${marks.length}`),
              ),
              groups.length === 0
                ? h('p', { className: 'pta-hint' }, onlyErrors && marks.length > 0 ? t('noErrors') : t('noMarks'))
                : h('div', { className: 'pta-groups' },
                  groups.map((group) => h('section', { className: 'pta-group', key: group.page },
                    h('h4', { className: 'pta-page-title' }, t('pageHeading', { page: group.page })),
                    h('div', { className: 'pta-cards' },
                      group.marks.map((mark) => h(TeacherMarkCard, {
                        key: mark.id,
                        mark,
                        answer: mark.anchor && mark.anchor.kind === 'answer'
                          ? answersById.get(mark.anchor.answerId) || null
                          : null,
                        t,
                      })),
                    ),
                  )),
                ),
            ),
      );
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, ru }), 'pdf-teacher: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_TYPE_ID,
          locale: NS,
          inject: (sessionId) => ({ openSessionId: sessionId }),
        }, TeacherPane)), 'pdf-teacher: review page');
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_TYPE_ID,
          kind: TAB_KIND,
          priority: 'extension',
          title: () => t('tabTitle'),
          guide: [{
            id: 'check',
            order: 16,
            title: () => t('guideTitle'),
            description: () => t('guideDescription'),
            icon: TeacherIcon,
          }],
        }), 'pdf-teacher: review type');
      },
    };
  },
});
