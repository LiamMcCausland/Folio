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
import {findWikiLinkAt} from '../../shared/wikiLinks.js';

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
 *   livePreviewEnabled: boolean,
 *   noteId?: string,
 *   hasWorkspace?: boolean,
 *   onOpenWikiLink?: (target: string) => void,
 *   onPasteImage?: (file: File) => Promise<string>
 * }} props
 */
const CodeMirrorEditor = forwardRef(function CodeMirrorEditor({value, onChange, vimEnabled, livePreviewEnabled, noteId, hasWorkspace, onOpenWikiLink, onPasteImage}, ref) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  // A compartment lets us add/remove vim keybindings without rebuilding the view.
  const vimCompartment = useRef(new Compartment());
  // Live preview is also toggled in place so switching modes keeps the cursor.
  const previewCompartment = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onOpenWikiLinkRef = useRef(onOpenWikiLink);
  onOpenWikiLinkRef.current = onOpenWikiLink;
  const onPasteImageRef = useRef(onPasteImage);
  onPasteImageRef.current = onPasteImage;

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
          previewCompartment.current.of(livePreviewEnabled ? livePreview({noteId, hasWorkspace}) : []),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            'aria-label': 'Markdown editor',
            role: 'textbox',
            'aria-multiline': 'true',
            spellcheck: 'false',
          }),
          EditorView.domEventHandlers({
            paste(event, view) {
              const items = event.clipboardData?.items;
              if (!items || !onPasteImageRef.current) return false;
              const imageItem = [...items].find(
                (item) => item.kind === 'file' && item.type.startsWith('image/'),
              );
              if (!imageItem) return false;
              event.preventDefault();
              const file = imageItem.getAsFile();
              if (!file) return true;
              const {from, to} = view.state.selection.main;
              const pasteFrom = from;
              const pasteTo = to;
              Promise.resolve(onPasteImageRef.current(file))
                .then((markdown) => {
                  if (!markdown || viewRef.current !== view) return;
                  const length = view.state.doc.length;
                  const start = Math.min(pasteFrom, length);
                  const end = Math.min(pasteTo, length);
                  view.dispatch({
                    changes: {from: start, to: end, insert: markdown},
                    selection: {anchor: start + markdown.length},
                  });
                  view.focus();
                })
                .catch(() => {});
              return true;
            },
            mousedown(event, view) {
              if (!(event.metaKey || event.ctrlKey)) return false;
              const pos = view.posAtCoords({x: event.clientX, y: event.clientY});
              if (pos == null) return false;
              const line = view.state.doc.lineAt(pos);
              const wikiLink = findWikiLinkAt(line.text, pos - line.from);
              if (!wikiLink) return false;
              event.preventDefault();
              onOpenWikiLinkRef.current?.(wikiLink.target);
              return true;
            },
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
      effects: previewCompartment.current.reconfigure(
        livePreviewEnabled ? livePreview({noteId, hasWorkspace}) : [],
      ),
    });
  }, [livePreviewEnabled, noteId, hasWorkspace]);

  return <div className="code-editor" ref={hostRef} />;
});

export default CodeMirrorEditor;
