/**
 * Owns the note library: loading, autosaving, revision tracking and errors.
 *
 * Autosave is deliberately serialized. Only one PUT may be in flight at a time,
 * and every request carries the revision of the last successful read/write so a
 * stale window cannot overwrite newer edits from another window.
 */
import {useEffect, useRef, useState} from 'react';
import {AUTOSAVE_DELAY_MS} from '../shared/constants.js';
import {fetchLibrary, saveLibrary} from '../shared/api.js';

/**
 * @param {{
 *   createSeedData: () => any,
 *   applyPreferences?: (preferences: any) => void,
 *   exclusiveRef: {current: boolean}
 * }} options
 */
export function useLibrary({createSeedData, applyPreferences, exclusiveRef}) {
  const [library, setLibrary] = useState(null);
  const [saveStatus, setSaveStatus] = useState('Loading…');
  const [error, setError] = useState('');

  const latestLibrary = useRef(null);
  const pendingLibrary = useRef(null);
  const isSaving = useRef(false);
  const saveTimer = useRef();
  const isReady = useRef(false);
  const revision = useRef('');

  /** Load the library once on startup, then keep preferences in sync. */
  useEffect(() => {
    let isDisposed = false;

    fetchLibrary()
      .then(({data, revision: nextRevision}) => {
        if (isDisposed) return;
        revision.current = nextRevision;
        const loaded = data || createSeedData();
        latestLibrary.current = loaded;
        setLibrary(loaded);
        applyPreferences?.(loaded.preferences);
        isReady.current = true;
        setSaveStatus(data ? 'Saved locally' : 'Saving…');
        if (!data) schedule(loaded);
      })
      .catch((loadError) => setError(loadError.message));

    return () => {
      isDisposed = true;
      clearTimeout(saveTimer.current);
    };
  }, []);

  /** Warn before closing while a save is pending or in flight. */
  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (pendingLibrary.current || isSaving.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    const flushWhenHidden = () => {
      if (document.hidden) flush();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', flushWhenHidden);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Queues a library snapshot and restarts the debounce timer. */
  function schedule(nextLibrary) {
    pendingLibrary.current = nextLibrary;
    setSaveStatus('Saving…');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, AUTOSAVE_DELAY_MS);
  }

  /** Sends the pending snapshot, keeping at most one request in flight. */
  async function flush() {
    if (isSaving.current || !pendingLibrary.current) return;
    isSaving.current = true;
    const libraryToSave = pendingLibrary.current;
    pendingLibrary.current = null;

    try {
      const {revision: nextRevision} = await saveLibrary(libraryToSave, String(revision.current));
      revision.current = nextRevision;
      setSaveStatus(pendingLibrary.current ? 'Saving…' : 'Saved locally');
      setError('');
    } catch (saveError) {
      if (!pendingLibrary.current) pendingLibrary.current = libraryToSave;
      setSaveStatus('Not saved');
      setError(saveError.message);
      isSaving.current = false;
      return;
    }

    isSaving.current = false;
    if (pendingLibrary.current) flush();
  }

  /** Applies an immutable update and schedules a save. */
  function change(updater) {
    if (exclusiveRef.current) return;
    const nextLibrary = updater(latestLibrary.current);
    latestLibrary.current = nextLibrary;
    setLibrary(nextLibrary);
    schedule(nextLibrary);
  }

  /** Persists a preference once the initial library has loaded. */
  function setPreference(key, value) {
    if (!isReady.current) return;
    if (latestLibrary.current?.preferences?.[key] === value) return;
    change((current) => ({
      ...current,
      preferences: {...current.preferences, [key]: value},
    }));
  }

  /** Swaps in a workspace's library without scheduling a write. */
  function replaceLibrary(nextLibrary, nextRevision) {
    if (nextRevision) revision.current = nextRevision;
    latestLibrary.current = nextLibrary;
    setLibrary(nextLibrary);
    isReady.current = true;
  }

  /**
   * Replaces the library immediately (used by JSON restore). Waits for any
   * in-flight autosave first so the backup is not overwritten by stale data.
   */
  async function overwriteLibrary(nextLibrary) {
    clearTimeout(saveTimer.current);
    if (isSaving.current || pendingLibrary.current) {
      await flush();
      if (isSaving.current || pendingLibrary.current) {
        throw Error('Wait for your current changes to save, then try restore again.');
      }
    }
    const {revision: nextRevision} = await saveLibrary(nextLibrary, String(revision.current));
    revision.current = nextRevision;
    replaceLibrary(nextLibrary);
    setSaveStatus('Saved locally');
  }

  return {
    library,
    saveStatus,
    error,
    setError,
    change,
    flush,
    setPreference,
    replaceLibrary,
    overwriteLibrary,
  };
}
