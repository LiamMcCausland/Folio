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
import {resolveImageSource} from '../../shared/ui.js';

const isMermaidBlock = (className) => /language-mermaid/.test(className || '');

/**
 * @param {{
 *   body: string,
 *   noteId: string,
 *   hasWorkspace: boolean,
 *   theme: string
 * }} props
 */
export default function MarkdownPreview({body, noteId, hasWorkspace, theme}) {
  const components = {
    a: ({children, ...linkProps}) => (
      <a {...linkProps} target="_blank" rel="noreferrer">
        {children}
      </a>
    ),
    img: ({alt, src}) => {
      const resolved = resolveImageSource(src, noteId, hasWorkspace);
      if (!resolved) {
        return <span className="image-placeholder">[Image{alt ? ': ' + alt : ''}]</span>;
      }
      return <img src={resolved} alt={alt || ''} loading="lazy" />;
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

  return (
    <article className="markdown">
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeHighlight, rehypeKatex]}
        components={components}
      >
        {body || '*Your preview will appear here.*'}
      </Markdown>
    </article>
  );
}
