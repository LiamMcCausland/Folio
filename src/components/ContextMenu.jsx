/**
 * Small floating context menu used by the sidebar file tree.
 * Closes on outside click, Escape, scroll or resize.
 */
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';

export default function ContextMenu({x, y, items, onClose}) {
  const ref = useRef(null);
  const [position, setPosition] = useState({left: x, top: y});

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(x, window.innerWidth - rect.width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - rect.height - 8)),
    });
  }, [x, y, items.length]);

  useEffect(() => {
    const closeOnOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onClose();
    };
    const closeOnKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', closeOnOutside, true);
    window.addEventListener('keydown', closeOnKey);
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('mousedown', closeOnOutside, true);
      window.removeEventListener('keydown', closeOnKey);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  return (
    <div className="context-menu" role="menu" ref={ref} style={position}>
      {items.map((item, index) => {
        if (item.divider || item.type === 'divider') {
          return <div className="context-menu-divider" key={'divider-' + index} role="separator" />;
        }
        const Icon = item.icon;
        return (
          <button
            type="button"
            role="menuitem"
            key={item.label}
            className={item.danger ? 'context-menu-item danger' : 'context-menu-item'}
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onClick?.();
            }}
          >
            {Icon ? <Icon size={14} /> : <span className="context-menu-icon-spacer" />}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
