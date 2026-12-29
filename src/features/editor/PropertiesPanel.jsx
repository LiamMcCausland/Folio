/**
 * Frontmatter properties form shown under the note title.
 * Edits are written straight into the note's YAML block by the parent.
 */
import React, {useState} from 'react';
import {ChevronDown, ChevronRight, Plus, SlidersHorizontal, X} from 'lucide-react';
import {parsePropertyInput} from '../../shared/frontmatter.js';

export default function PropertiesPanel({properties, onChange}) {
  const entries = Object.entries(properties || {});
  const [open, setOpen] = useState(true);
  const [adding, setAdding] = useState(false);
  const [draftKey, setDraftKey] = useState('');
  const [draftValue, setDraftValue] = useState('');

  function updateProperty(key, rawValue) {
    const existing = properties[key];
    let nextValue;
    if (typeof existing === 'boolean') nextValue = Boolean(rawValue);
    else if (Array.isArray(existing)) {
      nextValue = String(rawValue)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    } else if (typeof existing === 'number') {
      const parsed = Number(rawValue);
      nextValue = rawValue === '' || Number.isNaN(parsed) ? rawValue : parsed;
    } else {
      nextValue = rawValue;
    }
    onChange({...properties, [key]: nextValue});
  }

  function removeProperty(key) {
    const next = {...properties};
    delete next[key];
    onChange(next);
  }

  function addProperty() {
    const key = draftKey.trim();
    if (!key || Object.prototype.hasOwnProperty.call(properties, key)) return;
    onChange({...properties, [key]: draftValue.trim() === '' ? '' : parsePropertyInput(draftValue)});
    setDraftKey('');
    setDraftValue('');
    setAdding(false);
  }

  return (
    <section className="properties-panel">
      <div className="properties-header">
        <button
          type="button"
          className="properties-toggle"
          aria-expanded={open}
          onClick={() => setOpen((visible) => !visible)}
        >
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <SlidersHorizontal size={13} />
          Properties
          {entries.length > 0 && <small>{entries.length}</small>}
        </button>
        <button
          type="button"
          className="properties-add"
          onClick={() => {
            setOpen(true);
            setAdding(true);
          }}
        >
          <Plus size={12} /> Add property
        </button>
      </div>

      {open && (
        <div className="properties-list">
          {entries.map(([key, value]) => (
            <div className="property-row" key={key}>
              <span className="property-key" title={key}>{key}</span>
              {typeof value === 'boolean' ? (
                <input
                  type="checkbox"
                  aria-label={key}
                  checked={value}
                  onChange={(event) => updateProperty(key, event.target.checked)}
                />
              ) : (
                <input
                  className="property-value"
                  aria-label={key}
                  value={Array.isArray(value) ? value.join(', ') : String(value ?? '')}
                  onChange={(event) => updateProperty(key, event.target.value)}
                />
              )}
              <button
                type="button"
                className="property-remove"
                aria-label={'Remove property ' + key}
                onClick={() => removeProperty(key)}
              >
                <X size={12} />
              </button>
            </div>
          ))}

          {adding && (
            <div className="property-row property-new">
              <input
                className="property-key-input"
                aria-label="Property name"
                placeholder="name"
                list="property-key-suggestions"
                value={draftKey}
                onChange={(event) => setDraftKey(event.target.value)}
              />
              <input
                className="property-value"
                aria-label="Property value"
                placeholder="value"
                value={draftValue}
                onChange={(event) => setDraftValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addProperty();
                  } else if (event.key === 'Escape') {
                    setAdding(false);
                  }
                }}
              />
              <button
                type="button"
                className="property-confirm"
                aria-label="Save property"
                disabled={!draftKey.trim() || Object.prototype.hasOwnProperty.call(properties, draftKey.trim())}
                onClick={addProperty}
              >
                <Plus size={12} />
              </button>
              <button
                type="button"
                className="property-remove"
                aria-label="Cancel new property"
                onClick={() => {
                  setAdding(false);
                  setDraftKey('');
                  setDraftValue('');
                }}
              >
                <X size={12} />
              </button>
            </div>
          )}

          {!entries.length && !adding && <p className="properties-empty">No frontmatter properties yet.</p>}
          <datalist id="property-key-suggestions">
            <option value="tags" />
            <option value="status" />
            <option value="due" />
            <option value="aliases" />
            <option value="author" />
            <option value="created" />
          </datalist>
        </div>
      )}
    </section>
  );
}
