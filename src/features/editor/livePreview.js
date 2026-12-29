/**
 * "Live preview" decorations for the Markdown editor.
 *
 * This is a lightweight WYSIWYG layer rather than a separate rich-text editor:
 * the document stays plain Markdown, but syntax markers are hidden when the
 * cursor is elsewhere and block elements are styled inline (headings, quotes,
 * links, emphasis, fenced code, math). Keeping it in CodeMirror means vim
 * motions keep working.
 */
import {Decoration, EditorView, ViewPlugin, WidgetType} from '@codemirror/view';
import {StateField} from '@codemirror/state';
import {syntaxTree} from '@codemirror/language';
import katex from 'katex';
import {resolveWikiEmbedSource} from '../../shared/ui.js';

const IMAGE_EMBED_EXT_RE = /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i;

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

/** Renders ![[image.png]] embeds inline in live preview. */
class WikiImageWidget extends WidgetType {
  constructor(filename, alt, src) {
    super();
    this.filename = filename;
    this.alt = alt;
    this.src = src;
  }

  eq(other) {
    return other.filename === this.filename && other.alt === this.alt && other.src === this.src;
  }

  toDOM() {
    const wrap = document.createElement('span');
    wrap.className = 'cm-live-image';
    if (!this.src) {
      wrap.textContent = this.alt;
      return wrap;
    }
    const img = document.createElement('img');
    img.src = this.src;
    img.alt = this.alt;
    img.loading = 'lazy';
    img.onerror = () => {
      wrap.textContent = '[Image: ' + this.alt + ']';
    };
    wrap.appendChild(img);
    return wrap;
  }
}

/** Renders inline or display math with KaTeX inside the editor. */
class MathWidget extends WidgetType {
  constructor(source, isDisplay) {
    super();
    this.source = source;
    this.isDisplay = isDisplay;
  }

  eq(other) {
    return other.source === this.source && other.isDisplay === this.isDisplay;
  }

  toDOM() {
    const node = document.createElement(this.isDisplay ? 'div' : 'span');
    node.className = 'cm-live-math' + (this.isDisplay ? ' cm-live-math-block' : '');
    node.innerHTML = katex.renderToString(this.source, {
      displayMode: this.isDisplay,
      throwOnError: false,
      output: 'html',
    });
    return node;
  }
}

/** Line numbers touched by the current selection. */
function selectedLineNumbers(state) {
  const lines = new Set();
  for (const range of state.selection.ranges) {
    const start = state.doc.lineAt(range.from).number;
    const end = state.doc.lineAt(range.to).number;
    for (let line = start; line <= end; line++) lines.add(line);
  }
  return lines;
}

/** Ranges occupied by fenced or inline code, where $ must stay literal. */
function codeRanges(state) {
  const ranges = [];
  syntaxTree(state).iterate({
    enter: (node) => {
      if (node.name === 'FencedCode' || node.name === 'InlineCode' || node.name === 'CodeBlock') {
        ranges.push({from: node.from, to: node.to});
      }
    },
  });
  return ranges;
}

function overlaps(ranges, from, to) {
  return ranges.some((range) => from < range.to && to > range.from);
}

function touchesSelection(state, from, to) {
  const active = selectedLineNumbers(state);
  const start = state.doc.lineAt(from).number;
  const end = state.doc.lineAt(to).number;
  for (let line = start; line <= end; line++) {
    if (active.has(line)) return true;
  }
  return false;
}

/**
 * Builds math replacements in a state field because block replacements may span
 * line breaks only outside view plugins.
 */
function buildMath(state) {
  const text = state.doc.toString();
  const ranges = codeRanges(state);
  const decorations = [];
  const claimed = [];

  const addMath = (match, isDisplay) => {
    const from = match.index;
    const to = from + match[0].length;
    if (overlaps(ranges, from, to)) return;
    if (claimed.some((range) => from < range.to && to > range.from)) return;
    if (touchesSelection(state, from, to)) return;

    if (isDisplay) {
      // Display math only collapses when it owns whole lines; otherwise the
      // source stays visible so the block boundaries are never ambiguous.
      const startsLine = state.doc.lineAt(from).from === from;
      const endsLine = state.doc.lineAt(to).to === to;
      if (!startsLine || !endsLine) return;
    }

    claimed.push({from, to});
    decorations.push(
      Decoration.replace({
        widget: new MathWidget(match[1].trim(), isDisplay),
        block: isDisplay,
      }).range(from, to),
    );
  };

  for (const match of text.matchAll(/\$\$([\s\S]+?)\$\$/g)) addMath(match, true);
  for (const match of text.matchAll(/(?<!\$)\$([^$\n]+?)\$(?!\$)/g)) addMath(match, false);

  decorations.sort((left, right) => left.from - right.from || left.to - right.to);
  return Decoration.set(decorations, true);
}

const mathField = StateField.define({
  create: (state) => buildMath(state),
  update: (decorations, transaction) =>
    transaction.docChanged || transaction.selection ? buildMath(transaction.state) : decorations,
  provide: (field) => EditorView.decorations.from(field),
});

/** Builds styling decorations for the visible ranges only. */
function buildDecorations(view, options = {}) {
  const {state} = view;
  const decorations = [];
  const codeLines = new Set();
  const codeSpans = [];
  const activeLines = selectedLineNumbers(state);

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

        if (name === 'FencedCode' || name === 'CodeBlock' || name === 'InlineCode') {
          codeSpans.push({from: node.from, to: node.to});
        }

        if (name === 'FencedCode') {
          const firstLine = state.doc.lineAt(node.from).number;
          const lastLine = state.doc.lineAt(node.to).number;
          for (let line = firstLine; line <= lastLine; line++) codeLines.add(line);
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

        if (name === 'QuoteMark') {
          decorations.push(
            Decoration.line({class: 'cm-live-quote'}).range(state.doc.lineAt(node.from).from),
          );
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

  const embedRanges = [];
  for (const {from, to} of view.visibleRanges) {
    const text = state.doc.sliceString(from, to);
    for (const match of text.matchAll(/!\[\[([^\[\]\n]+)\]\]/g)) {
      const matchFrom = from + (match.index || 0);
      const matchTo = matchFrom + match[0].length;
      if (overlaps(codeSpans, matchFrom, matchTo)) continue;
      if (activeLines.has(state.doc.lineAt(matchFrom).number)) continue;
      const [rawTarget, ...aliasParts] = match[1].split('|');
      const target = rawTarget.split('#')[0].trim();
      if (!target || !IMAGE_EMBED_EXT_RE.test(target)) continue;
      const alias = aliasParts.join('|').trim() || target;
      const src = options.hasWorkspace ? resolveWikiEmbedSource(target) : '';
      embedRanges.push({from: matchFrom, to: matchTo});
      decorations.push(
        Decoration.replace({
          widget: new WikiImageWidget(target, alias, src),
        }).range(matchFrom, matchTo),
      );
    }
    for (const match of text.matchAll(/\[\[([^\[\]\n]+)\]\]/g)) {
      const localIndex = match.index || 0;
      if (localIndex > 0 && text[localIndex - 1] === '!') continue;
      const matchFrom = from + localIndex;
      const matchTo = matchFrom + match[0].length;
      if (overlaps(embedRanges, matchFrom, matchTo)) continue;
      if (overlaps(codeSpans, matchFrom, matchTo)) continue;
      if (activeLines.has(state.doc.lineAt(matchFrom).number)) continue;
      decorations.push(Decoration.mark({class: 'cm-live-wikilink'}).range(matchFrom, matchTo));
    }
  }

  for (const lineNumber of codeLines) {
    decorations.push(
      Decoration.line({class: 'cm-live-codeblock'}).range(state.doc.line(lineNumber).from),
    );
  }

  decorations.sort((left, right) => left.from - right.from || left.to - right.to);
  return Decoration.set(decorations, true);
}

function createLivePreviewPlugin(options) {
  return ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.decorations = buildDecorations(view, options);
      }

      update(update) {
        if (update.docChanged || update.selectionSet || update.viewportChanged) {
          this.decorations = buildDecorations(update.view, options);
        }
      }
    },
    {decorations: (value) => value.decorations},
  );
}

/** Returns the extension bundle for live-preview mode. */
export function livePreview(options = {}) {
  return [createLivePreviewPlugin(options), mathField, EditorView.lineWrapping];
}
