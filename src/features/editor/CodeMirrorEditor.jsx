/**
 * CodeMirror-backed Markdown editor.
 *
 * Runs in the renderer. Exposes a small imperative API to App so the formatting
 * toolbar can read the selection, wrap it, and restore focus/selection without
 * lifting CodeMirror state into React.
 */
import React, {useEffect, useRef, forwardRef, useImperativeHandle} from 'react';
import {EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection} from '@codemirror/view';
import {EditorState, Compartment} from '@codemirror/state';
import {vim} from '@replit/codemirror-vim';
import {livePreview} from './livePreview.js';
import {markdown} from '@codemirror/lang-markdown';
import {languages} from '@codemirror/language-data';
import {syntaxHighlighting, HighlightStyle} from '@codemirror/language';
import {tags} from '@lezer/highlight';

/** Token colours reuse CSS variables so themes restyle the editor automatically. */
const syntaxColors = HighlightStyle.define([
  {tag: tags.heading, color: 'var(--syntax-heading)', fontWeight: '700'},
  {tag: tags.processingInstruction, color: 'var(--syntax-marker)'},
  {tag: tags.monospace, color: 'var(--syntax-code)', backgroundColor: 'var(--field)', borderRadius: '4px'},
  {tag: tags.strong, fontWeight: '700', color: 'var(--syntax-heading)'},
  {tag: tags.emphasis, fontStyle: 'italic'},
  {tag: tags.link, color: 'var(--accent)', textDecoration: 'underline'},
  {tag: tags.url, color: 'var(--accent)'},
  {tag: tags.quote, color: 'var(--syntax-marker)'},
  {tag: tags.list, color: 'var(--syntax-marker)'},
  // Fenced code: colours come from the embedded language grammar.
  {tag: tags.keyword, color: 'var(--syntax-marker)', fontWeight: '600'},
  {tag: tags.string, color: 'var(--syntax-code)'},
  {tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic'},
  {tag: [tags.number, tags.bool, tags.null], color: 'var(--syntax-code)'},
  {tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--accent)'},
  {tag: [tags.typeName, tags.className], color: 'var(--syntax-heading)'},
  {tag: tags.propertyName, color: 'var(--text)'},
  {tag: tags.operator, color: 'var(--muted)'},
]);

/**
 * @param {{
 *   value: string,
 *   onChange: (value: string) => void,
 *   vimEnabled: boolean,
 *   livePreviewEnabled: boolean
 * }} props
 */
const CodeMirrorEditor = forwardRef(function CodeMirrorEditor({value, onChange, vimEnabled, livePreviewEnabled}, ref) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  // A compartment lets us add/remove vim keybindings without rebuilding the view.
  const vimCompartment = useRef(new Compartment());
  // Live preview is also toggled in place so switching modes keeps the cursor.
  const previewCompartment = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // The formatting toolbar only needs these four operations, so expose just
  // those instead of the whole EditorView.
  useImperativeHandle(ref, () => ({
    get selectionStart() {
      return viewRef.current?.state.selection.main.from || 0;
    },
    get selectionEnd() {
      return viewRef.current?.state.selection.main.to || 0;
    },
    focus() {
      viewRef.current?.focus();
    },
    setSelectionRange(from, to) {
      viewRef.current?.dispatch({selection: {anchor: from, head: to}});
    },
  }));

  // Create the editor once. Note changes are pushed in through the effect below
  // instead of recreating the view on every keystroke.
  useEffect(() => {
    viewRef.current = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          drawSelection(),
          markdown({codeLanguages: languages}),
          syntaxHighlighting(syntaxColors),
          vimCompartment.current.of(vimEnabled ? vim() : []),
          previewCompartment.current.of(livePreviewEnabled ? livePreview() : []),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            'aria-label': 'Markdown editor',
            role: 'textbox',
            'aria-multiline': 'true',
            spellcheck: 'false',
          }),
          keymap.of([
            {
              key: 'Tab',
              run: (view) => {
                view.dispatch(view.state.replaceSelection('  '));
                return true;
              },
            },
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
    });

    return () => viewRef.current.destroy();
  }, []);

  // Keep the editor in sync when the active note changes outside CodeMirror.
  useEffect(() => {
    const view = viewRef.current;
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({changes: {from: 0, to: view.state.doc.length, insert: value}});
    }
  }, [value]);

  // Toggle vim motions live when the preference changes.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: vimCompartment.current.reconfigure(vimEnabled ? vim() : []),
    });
  }, [vimEnabled]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: previewCompartment.current.reconfigure(livePreviewEnabled ? livePreview() : []),
    });
  }, [livePreviewEnabled]);

  return <div className="code-editor" ref={hostRef} />;
});

export default CodeMirrorEditor;
