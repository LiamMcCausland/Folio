/**
 * "Live preview" decorations for the Markdown editor.
 *
 * This is a lightweight WYSIWYG layer rather than a separate rich-text editor:
 * the document stays plain Markdown, but syntax markers are hidden when the
 * cursor is elsewhere and block elements are styled inline (headings, quotes,
 * links, emphasis). Keeping it in CodeMirror means vim motions keep working.
 */
import {Decoration, EditorView, ViewPlugin} from '@codemirror/view';
import {syntaxTree} from '@codemirror/language';

// Markers that only exist to describe structure; hide them while not editing.
const HIDDEN_MARKS = new Set([
  'HeaderMark',
  'EmphasisMark',
  'CodeMark',
  'StrikethroughMark',
  'LinkMark',
  'URL',
  'QuoteMark',
  'CodeInfo',
]);

const hidden = Decoration.replace({});

/**
 * Builds decorations for the visible ranges only, which keeps large documents
 * cheap to render.
 */
function buildDecorations(view) {
  const {state} = view;
  const decorations = [];

  // The cursor's line always shows raw Markdown so editing stays predictable.
  const activeLines = new Set();
  for (const range of state.selection.ranges) {
    const startLine = state.doc.lineAt(range.from).number;
    const endLine = state.doc.lineAt(range.to).number;
    for (let line = startLine; line <= endLine; line++) activeLines.add(line);
  }

  for (const {from, to} of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter: (node) => {
        const name = node.name;

        if (/^ATXHeading[1-6]$/.test(name)) {
          const level = Number(name.slice(-1));
          decorations.push(
            Decoration.line({class: 'cm-live-title' + level}).range(state.doc.lineAt(node.from).from),
          );
        }

        if (name === 'QuoteMark') {
          decorations.push(
            Decoration.line({class: 'cm-live-quote'}).range(state.doc.lineAt(node.from).from),
          );
        }

        if (name === 'StrongEmphasis') {
          decorations.push(Decoration.mark({class: 'cm-live-strong'}).range(node.from, node.to));
        }

        if (name === 'Emphasis') {
          decorations.push(Decoration.mark({class: 'cm-live-em'}).range(node.from, node.to));
        }

        if (name === 'InlineCode') {
          decorations.push(Decoration.mark({class: 'cm-live-code'}).range(node.from, node.to));
        }

        if (name === 'Strikethrough') {
          decorations.push(Decoration.mark({class: 'cm-live-strike'}).range(node.from, node.to));
        }

        if (name === 'Link') {
          decorations.push(Decoration.mark({class: 'cm-live-link'}).range(node.from, node.to));
        }

        if (HIDDEN_MARKS.has(name) && node.to > node.from) {
          const lineNumber = state.doc.lineAt(node.from).number;
          if (!activeLines.has(lineNumber)) {
            decorations.push(hidden.range(node.from, node.to));
          }
        }
      },
    });
  }

  // Decorations must be sorted by position for CodeMirror.
  decorations.sort((left, right) => left.from - right.from || left.to - right.to);
  return Decoration.set(decorations, true);
}

const livePreviewPlugin = ViewPlugin.fromClass(
  class {
    constructor(view) {
      this.decorations = buildDecorations(view);
    }

    update(update) {
      if (update.docChanged || update.selectionSet || update.viewportChanged) {
        this.decorations = buildDecorations(update.view);
      }
    }
  },
  {decorations: (value) => value.decorations},
);

/** Returns the extension bundle for live-preview mode. */
export function livePreview() {
  return [livePreviewPlugin, EditorView.lineWrapping];
}
