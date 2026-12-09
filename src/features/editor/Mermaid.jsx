/**
 * Lazy Mermaid renderer.
 *
 * Mermaid is a large dependency, so it is imported only when a document
 * actually contains a diagram. Invalid diagrams fall back to the source text
 * so the author can see what failed instead of an empty block.
 */
import React, {useEffect, useId, useState} from 'react';

export default function Mermaid({chart, theme}) {
  const [svg, setSvg] = useState('');
  const baseId = useId().replace(/[^a-zA-Z0-9]/g, '');

  useEffect(() => {
    let isActive = true;

    (async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: theme === 'light' ? 'default' : 'dark',
        });
        const rendered = await mermaid.render('mermaid-' + baseId, chart.trim());
        if (isActive) setSvg(rendered.svg);
      } catch (error) {
        if (isActive) setSvg('');
      }
    })();

    return () => {
      isActive = false;
    };
  }, [chart, theme, baseId]);

  if (!svg) {
    return (
      <pre className="mermaid-fallback">
        <code>{chart}</code>
      </pre>
    );
  }

  return <div className="mermaid" dangerouslySetInnerHTML={{__html: svg}} />;
}
