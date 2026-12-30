/**
 * Read-only Markdown preview.
 *
 * Owns the react-markdown configuration: external links open in a new tab,
 * images resolve through the workspace API, and mermaid code fences render as
 * diagrams instead of highlighted code.
 */
import React from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import Mermaid from './Mermaid.jsx';
import remarkWikiLinks from './wikiLinkRemark.js';
import {resolveImageSource, resolveWikiEmbedSource} from '../../shared/ui.js';
import {parseFrontmatter} from '../../shared/frontmatter.js';
import {parseTaskLine} from '../../shared/tasks.js';

const isMermaidBlock = (className) => /language-mermaid/.test(className || '');

/**
 * @param {{
 *   body: string,
 *   noteId: string,
 *   hasWorkspace: boolean,
 *   theme: string,
 *   resolveWikiTarget?: (target: string) => any,
 *   onOpenWikiLink?: (target: string) => void,
 *   onToggleTask?: (lineIndex: number, completed: boolean) => void
 * }} props
 */
export default function MarkdownPreview({body, noteId, hasWorkspace, theme, resolveWikiTarget, onOpenWikiLink, onToggleTask}) {
  const taskLineIndexes = String(body || '')
    .split('\n')
    .map((line, index) => (parseTaskLine(line) ? index : null))
    .filter((index) => index !== null);
  let taskCheckboxIndex = 0;
  const components = {
    input: ({type, checked, disabled: _disabled, ...inputProps}) => {
      if (type === 'checkbox') {
        const lineIndex = taskLineIndexes[taskCheckboxIndex++];
        return (
          <input
            type="checkbox"
            checked={Boolean(checked)}
            aria-label="Toggle task"
            onChange={(event) => {
              if (lineIndex !== undefined) onToggleTask?.(lineIndex, event.target.checked);
            }}
          />
        );
      }
      return <input type={type} {...inputProps} />;
    },
    a: ({children, href, ...linkProps}) => {
      if (href && href.startsWith('#wiki/')) {
        const target = decodeURIComponent(href.slice('#wiki/'.length));
        const exists = resolveWikiTarget ? Boolean(resolveWikiTarget(target)) : true;
        return (
          <a
            href={href}
            className={exists ? 'wiki-link' : 'wiki-link unresolved'}
            title={exists ? target : 'Create “' + target + '”'}
            onClick={(event) => {
              event.preventDefault();
              onOpenWikiLink?.(target);
            }}
          >
            {children}
          </a>
        );
      }
      return (
        <a {...linkProps} href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      );
    },
    img: ({alt, src, title}) => {
      let resolved;
      if (src && src.startsWith('#wiki-embed/')) {
        const filename = decodeURIComponent(src.slice('#wiki-embed/'.length));
        resolved = hasWorkspace ? resolveWikiEmbedSource(filename) : '';
      } else {
        resolved = resolveImageSource(src, noteId, hasWorkspace);
      }
      if (!resolved) {
        return <span className="image-placeholder">[Image{alt ? ': ' + alt : ''}]</span>;
      }
      return <img src={resolved} alt={alt || ''} title={title || ''} loading="lazy" />;
    },
    code: ({className, children, ...codeProps}) => {
      if (isMermaidBlock(className)) {
        return <Mermaid chart={String(children)} theme={theme} />;
      }
      return (
        <code className={className} {...codeProps}>
          {children}
        </code>
      );
    },
    // react-markdown wraps fenced code in <pre>. Skip that wrapper for mermaid
    // so the diagram is not nested inside a code block.
    pre: ({children}) => {
      const firstChild = Array.isArray(children) ? children[0] : children;
      if (firstChild?.props && isMermaidBlock(firstChild.props.className)) {
        return <>{children}</>;
      }
      return <pre>{children}</pre>;
    },
  };

  const previewBody = parseFrontmatter(body).content;
  return (
    <article className="markdown">
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath, remarkWikiLinks]}
        rehypePlugins={[rehypeHighlight, rehypeKatex]}
        components={components}
      >
        {previewBody || '*Your preview will appear here.*'}
      </Markdown>
    </article>
  );
}
