/**
 * Full-width month calendar: dated notes (daily notes / frontmatter date)
 * and open tasks due on each day. Clicking a day number opens or creates the
 * daily note for that date.
 */
import React, {useMemo, useState} from 'react';
import {CalendarDays, ChevronLeft, ChevronRight, FileText, PanelLeft, Square} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import {calendarEvents, monthLabel} from '../../shared/calendar.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPanel({
  notes,
  tasks,
  today,
  onOpenDay,
  onOpenNote,
  onToggleTask,
  onToggleSidebar,
}) {
  const [cursor, setCursor] = useState(() => {
    const [year, month] = today.split('-').map(Number);
    return {year, monthIndex: (month || 1) - 1};
  });
  const openTasks = useMemo(() => (tasks || []).filter((task) => !task.completed), [tasks]);
  const {days, eventsByDate} = useMemo(
    () => calendarEvents(notes, openTasks, cursor.year, cursor.monthIndex),
    [notes, openTasks, cursor.year, cursor.monthIndex],
  );
  const noteById = useMemo(() => new Map((notes || []).map((note) => [note.id, note])), [notes]);
  const monthNoteCount = days
    .filter((day) => day.inMonth)
    .reduce((total, day) => total + (eventsByDate[day.date]?.notes.length || 0), 0);
  const monthTaskCount = days
    .filter((day) => day.inMonth)
    .reduce((total, day) => total + (eventsByDate[day.date]?.tasks.length || 0), 0);

  function moveMonth(delta) {
    setCursor((current) => {
      const next = new Date(current.year, current.monthIndex + delta, 1, 12);
      return {year: next.getFullYear(), monthIndex: next.getMonth()};
    });
  }

  function goToday() {
    const [year, month] = today.split('-').map(Number);
    setCursor({year, monthIndex: (month || 1) - 1});
  }

  return (
    <main className="board-panel calendar-panel">
      <header className="calendar-header">
        <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={onToggleSidebar} />
        <div>
          <h2>{monthLabel(cursor.year, cursor.monthIndex)}</h2>
          <p>
            {monthNoteCount} dated {monthNoteCount === 1 ? 'note' : 'notes'} · {monthTaskCount}{' '}
            {monthTaskCount === 1 ? 'task' : 'tasks'} due
          </p>
        </div>
        <div className="calendar-nav">
          <IconButton icon={ChevronLeft} label="Previous month" onClick={() => moveMonth(-1)} />
          <button type="button" className="calendar-today-btn" onClick={goToday}>
            Today
          </button>
          <IconButton icon={ChevronRight} label="Next month" onClick={() => moveMonth(1)} />
        </div>
      </header>

      <div className="calendar-weekdays">
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>

      <div className="calendar-grid">
        {days.map((day) => {
          const events = eventsByDate[day.date] || {notes: [], tasks: []};
          const isToday = day.date === today;
          const visibleNotes = events.notes.slice(0, 3);
          const visibleTasks = events.tasks.slice(0, 3);
          const hiddenCount = events.notes.length + events.tasks.length - visibleNotes.length - visibleTasks.length;
          const className =
            'calendar-cell' +
            (day.inMonth ? '' : ' outside') +
            (isToday ? ' today' : '');
          return (
            <div key={day.date} className={className} data-date={day.date}>
              <div className="calendar-day-head">
                <button
                  type="button"
                  className="calendar-day-number"
                  aria-label={'Open daily note for ' + day.date}
                  title={'Open or create daily note for ' + day.date}
                  onClick={() => onOpenDay(day.date)}
                >
                  {day.day}
                </button>
                {isToday && <span className="calendar-today-dot" />}
              </div>
              <div className="calendar-day-items">
                {visibleNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    className="calendar-note-chip"
                    title={note.title}
                    onClick={() => onOpenNote(note)}
                  >
                    <FileText size={11} />
                    <span>{note.title}</span>
                  </button>
                ))}
                {visibleTasks.map((task) => (
                  <div key={task.noteId + ':' + task.lineIndex} className="calendar-task-chip">
                    <button
                      type="button"
                      className="calendar-task-check"
                      aria-label={'Mark “' + task.text + '” done'}
                      onClick={() => onToggleTask(task, true)}
                    >
                      <Square size={12} />
                    </button>
                    <button
                      type="button"
                      className="calendar-task-text"
                      title={task.text}
                      onClick={() => {
                        const sourceNote = noteById.get(task.noteId);
                        if (sourceNote) onOpenNote(sourceNote);
                      }}
                    >
                      {task.text}
                    </button>
                  </div>
                ))}
                {hiddenCount > 0 && <span className="calendar-more">+{hiddenCount} more</span>}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
