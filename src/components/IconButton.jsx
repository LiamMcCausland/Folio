/**
 * Icon-only button used by the sidebar, list header and editor toolbar.
 *
 * Wrapping this in one component keeps the aria-label/title pairing consistent
 * and gives every icon button the same hover and focus styling.
 */
import React from 'react';

/**
 * @param {{
 *   icon: React.ComponentType<{size?: number}>,
 *   label: string,
 *   onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void,
 *   active?: boolean,
 *   [key: string]: any
 * }} props
 */
export default function IconButton({icon: Icon, label, onClick, active: isActive, ...buttonProps}) {
  const className = isActive ? 'icon-button selected' : 'icon-button';
  return (
    <button
      type="button"
      className={className}
      title={label}
      aria-label={label}
      onClick={onClick}
      {...buttonProps}
    >
      <Icon size={16} />
    </button>
  );
}
