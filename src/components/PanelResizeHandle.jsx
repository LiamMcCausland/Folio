/**
 * Drag handle that resizes one of the left panels.
 *
 * Uses pointer capture so the gesture continues even when the cursor leaves the
 * narrow hit area. Width is reported to the parent, which clamps and persists it.
 */
import React, {useRef} from 'react';

/**
 * @param {{
 *   label: string,
 *   width: number,
 *   minWidth: number,
 *   maxWidth: number,
 *   onResize: (width: number) => void
 * }} props
 */
export default function PanelResizeHandle({label, width, minWidth, maxWidth, onResize}) {
  const dragState = useRef(null);
  const handleRef = useRef(null);

  function handlePointerDown(event) {
    event.preventDefault();
    handleRef.current.setPointerCapture(event.pointerId);
    dragState.current = {startX: event.clientX, startWidth: width};
    handleRef.current.classList.add('dragging');
  }

  function handlePointerMove(event) {
    if (!dragState.current) return;
    const proposed = dragState.current.startWidth + (event.clientX - dragState.current.startX);
    onResize(Math.min(maxWidth, Math.max(minWidth, proposed)));
  }

  function endDrag(event) {
    if (!dragState.current) return;
    dragState.current = null;
    handleRef.current?.classList.remove('dragging');
    if (handleRef.current?.hasPointerCapture(event.pointerId)) {
      handleRef.current.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <div
      ref={handleRef}
      className="panel-resize"
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    />
  );
}
