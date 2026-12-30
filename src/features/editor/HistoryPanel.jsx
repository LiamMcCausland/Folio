/**
 * Version history drawer: timeline of saved snapshots for the active note,
 * line diff against the current content, and one-click restore.
 */
import React, {useEffect, useMemo, useState} from 'react';
import {Clock, History, RotateCcw, X} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import {fetchHistory} from '../../shared/api.js';
import {diffLines} from '../../shared/diff.js';

function formatStamp(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const time = date.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
  if (sameDay) return 'Today, ' + time;
  return date.toLocaleDateString([], {month: 'short', day: 'numeric', year: 'numeric'}) + ', ' + time;
}

function relativeTime(timestamp) {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return minutes + ' min ago';
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.round(hours / 24);
  return days + (days === 1 ? ' day ago' : ' days ago');
}

function versionSnippet(version) {
  const line = String(version.body || '')
    .split('\n')
    .map((item) => item.replace(/^[#>*_\-\s]+/, '').trim())
    .find(Boolean);
  return line ? line.slice(0, 80) : 'Empty note';
}

export default function HistoryPanel({note, onClose, onRestore}) {
  const [versions, setVersions] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchHistory(note.id)
      .then(({data}) => {
        if (!active) return;
        const list = data?.versions || [];
        setVersions(list);
        setSelectedId(list[0]?.id || null);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Could not load history');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [note.id]);

  const selected = useMemo(
    () => versions.find((version) => version.id === selectedId) || versions[0] || null,
    [versions, selectedId],
  );
  const diff = useMemo(
    () => (selected ? diffLines(selected.body, note.body || '') : []),
    [selected, note.body],
  );
  const isCurrent =
    selected &&
    selected.body === (note.body || '') &&
    selected.title === (note.title || 'Untitled') &&
    selected.status === note.status &&
    !!selected.pinned === !!note.pinned;

  async function handleRestore() {
    if (!selected || restoring) return;
    if (!confirm('Restore this version from ' + formatStamp(selected.timestamp) + '? The current content is kept as a snapshot first.')) {
      return;
    }
    setRestoring(true);
    try {
      const restored = await onRestore(note.id, selected.id);
      if (restored) onClose();
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="modal-overlay history-overlay" onClick={onClose}>
      <section
        className="history-panel"
        role="dialog"
        aria-label="Version history"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="history-header">
          <div>
            <h2><History size={17} /> Version history</h2>
            <p>{note.title || 'Untitled note'}</p>
          </div>
          <IconButton icon={X} label="Close version history" onClick={onClose} />
        </header>

        {loading ? (
          <div className="history-empty">Loading versions…</div>
        ) : error ? (
          <div className="history-empty">{error}</div>
        ) : !versions.length ? (
          <div className="history-empty">No saved versions yet. Edits are snapshotted automatically.</div>
        ) : (
          <div className="history-body">
            <div className="history-timeline" aria-label="Version timeline">
              {versions.map((version) => (
                <button
                  key={version.id}
                  type="button"
                  className={version.id === (selected?.id || selectedId) ? 'history-entry active' : 'history-entry'}
                  onClick={() => setSelectedId(version.id)}
                >
                  <span className="history-dot" />
                  <strong><Clock size={11} /> {formatStamp(version.timestamp)}</strong>
                  <small>{relativeTime(version.timestamp)} · {String(version.body || '').length} chars</small>
                  <span className="history-snippet">{versionSnippet(version)}</span>
                </button>
              ))}
            </div>

            <div className="history-detail">
              {selected && (
                <>
                  <div className="history-detail-head">
                    <div>
                      <strong>{formatStamp(selected.timestamp)}</strong>
                      <small>
                        {relativeTime(selected.timestamp)}
                        {isCurrent ? ' · matches current note' : ' · changes to current note below'}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="primary history-restore"
                      disabled={restoring}
                      onClick={handleRestore}
                    >
                      <RotateCcw size={13} />
                      {restoring ? 'Restoring…' : 'Restore this version'}
                    </button>
                  </div>
                  <div className="history-diff" aria-label="Diff with current note">
                    {diff.map((line, index) => (
                      <div key={index} className={'diff-line diff-' + line.type}>
                        <span className="diff-sign">
                          {line.type === 'add' ? '+' : line.type === 'remove' ? '−' : ' '}
                        </span>
                        <code>{line.text || ' '}</code>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
