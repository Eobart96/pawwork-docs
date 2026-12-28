window.__ModuleLoader__.load({
  id: '@local/pawwork-sk-keyboard',
  factory() {
    // Repeated Alt+letter presses cycle through the accented forms and finally
    // return to the plain letter, e.g. Alt+A: á -> ä -> a -> á -> ...
    const VARIANT_ORDER = {
      a: ['á', 'ä', 'a'],
      c: ['č', 'c'],
      d: ['ď', 'd'],
      e: ['é', 'e'],
      i: ['í', 'i'],
      l: ['ĺ', 'ľ', 'l'],
      n: ['ň', 'n'],
      o: ['ó', 'ô', 'o'],
      r: ['ŕ', 'r'],
      s: ['š', 's'],
      t: ['ť', 't'],
      u: ['ú', 'u'],
      y: ['ý', 'y'],
      z: ['ž', 'z'],
    };
    const VARIANT_SEQUENCES = {};
    for (const [base, variants] of Object.entries(VARIANT_ORDER)) {
      VARIANT_SEQUENCES[base] = {
        lower: variants,
        upper: variants.map((value) => value.toUpperCase()),
      };
    }

    const MODIFIER_KEYS = new Set([
      'Alt', 'AltGraph', 'Shift', 'Control', 'Meta', 'CapsLock', 'OS', 'Super', 'Hyper', 'Fn', 'FnLock',
    ]);
    const TEXT_INPUT_TYPES = new Set(['', 'text', 'search', 'email', 'url', 'tel', 'password']);

    // The last Alt+letter insertion, so an immediate second press can replace it.
    let composition = null;

    function isTextInput(element) {
      if (!element || element.nodeType !== 1) return false;
      if (element.tagName === 'TEXTAREA') return !element.disabled && !element.readOnly;
      if (element.tagName !== 'INPUT') return false;
      if (element.disabled || element.readOnly) return false;
      return TEXT_INPUT_TYPES.has((element.getAttribute('type') || '').toLowerCase());
    }

    function editableHost(target) {
      if (!target) return null;
      if (isTextInput(target)) return target;
      let element = target.nodeType === 1 ? target : target.parentElement;
      while (element) {
        if (element.getAttribute) {
          const flag = element.getAttribute('contenteditable');
          if (flag === 'false') return null;
          if (flag === '' || flag === 'true' || flag === 'plaintext-only') return element;
        }
        element = element.parentElement;
      }
      return null;
    }

    function resetComposition() {
      composition = null;
    }

    function resolveBase(event) {
      const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
      if (/^[a-z]$/.test(key)) return key;
      // Under a non-Latin layout fall back to the physical letter key.
      const code = /^Key([A-Z])$/.exec(event.code || '');
      return code ? code[1].toLowerCase() : '';
    }

    function insertIntoTextControl(element, text) {
      try {
        if (document.execCommand('insertText', false, text)) return true;
      } catch {}
      const start = typeof element.selectionStart === 'number' ? element.selectionStart : element.value.length;
      const end = typeof element.selectionEnd === 'number' ? element.selectionEnd : start;
      const nextValue = element.value.slice(0, start) + text + element.value.slice(end);
      const prototype = element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
      if (descriptor && typeof descriptor.set === 'function') descriptor.set.call(element, nextValue);
      else element.value = nextValue;
      const caret = start + text.length;
      try {
        element.setSelectionRange(caret, caret);
      } catch {}
      try {
        element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
      } catch {
        try {
          element.dispatchEvent(new Event('input', { bubbles: true }));
        } catch {}
      }
      return true;
    }

    function insertIntoContentEditable(element, text) {
      const active = document.activeElement;
      if (active !== element && !(active && element.contains(active))) {
        try {
          element.focus({ preventScroll: true });
        } catch {}
      }
      try {
        if (document.execCommand('insertText', false, text)) return true;
      } catch {}
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return false;
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const node = document.createTextNode(text);
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      try {
        element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
      } catch {}
      return true;
    }

    function applyToTextControl(element, base, upper, variants) {
      const start = element.selectionStart;
      const end = element.selectionEnd;
      if (typeof start !== 'number' || typeof end !== 'number') return;
      const previous = composition;
      let index = 0;
      let repeating = false;
      if (
        previous
        && previous.kind === 'control'
        && previous.element === element
        && previous.base === base
        && previous.upper === upper
        && start === end
        && start === previous.start + previous.char.length
        && element.value.slice(previous.start, previous.start + previous.char.length) === previous.char
      ) {
        index = (previous.index + 1) % variants.length;
        repeating = true;
      }
      if (repeating) {
        element.setSelectionRange(previous.start, previous.start + previous.char.length);
      } else {
        element.setSelectionRange(start, end);
      }
      const next = variants[index];
      if (!insertIntoTextControl(element, next)) {
        resetComposition();
        return;
      }
      const caret = element.selectionStart;
      composition = {
        kind: 'control',
        element,
        base,
        upper,
        index,
        char: next,
        start: typeof caret === 'number' ? Math.max(0, caret - next.length) : previous ? previous.start : start,
      };
    }

    function selectionInside(selection, element) {
      if (!selection || selection.rangeCount === 0) return false;
      const range = selection.getRangeAt(0);
      return element.contains(range.commonAncestorContainer);
    }

    function applyToContentEditable(element, base, upper, variants) {
      const selection = window.getSelection();
      if (!selection || !selectionInside(selection, element)) return;
      const previous = composition;
      let index = 0;
      let repeating = false;
      if (
        previous
        && previous.kind === 'contenteditable'
        && previous.element === element
        && previous.base === base
        && previous.upper === upper
        && selection.isCollapsed
      ) {
        const saved = selection.getRangeAt(0).cloneRange();
        let matched = false;
        try {
          selection.modify('extend', 'backward', 'character');
          matched = selection.toString() === previous.char;
        } catch {}
        if (matched) {
          index = (previous.index + 1) % variants.length;
          repeating = true;
        } else {
          selection.removeAllRanges();
          selection.addRange(saved);
        }
      }
      const next = variants[index];
      if (!insertIntoContentEditable(element, next)) {
        resetComposition();
        return;
      }
      composition = {
        kind: 'contenteditable',
        element,
        base,
        upper,
        index,
        char: next,
      };
    }

    function applyShortcut(host, base, upper) {
      const sequences = VARIANT_SEQUENCES[base];
      if (!sequences) return;
      const variants = upper ? sequences.upper : sequences.lower;
      if (isTextInput(host)) applyToTextControl(host, base, upper, variants);
      else applyToContentEditable(host, base, upper, variants);
    }

    function onKeyDown(event) {
      if (MODIFIER_KEYS.has(event.key)) return;
      if (event.defaultPrevented) return;
      if (!event.altKey) {
        resetComposition();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.isComposing) {
        resetComposition();
        return;
      }
      if (typeof event.getModifierState === 'function' && event.getModifierState('AltGraph')) {
        resetComposition();
        return;
      }
      const base = resolveBase(event);
      if (!base || !VARIANT_SEQUENCES[base]) {
        resetComposition();
        return;
      }
      const host = editableHost(event.target);
      if (!host) {
        resetComposition();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
      if (event.repeat) return;
      const upper = Boolean(
        event.shiftKey
        || (typeof event.getModifierState === 'function' && event.getModifierState('CapsLock')),
      );
      applyShortcut(host, base, upper);
    }

    function onPointerDown() {
      resetComposition();
    }

    function onBlur() {
      resetComposition();
    }

    return {
      inject: [],
      apply(ctx) {
        ctx.effect(() => {
          window.addEventListener('keydown', onKeyDown, true);
          window.addEventListener('pointerdown', onPointerDown, true);
          window.addEventListener('blur', onBlur);
          return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('blur', onBlur);
            resetComposition();
          };
        }, 'sk-keyboard: input listener');
      },
    };
  },
});
