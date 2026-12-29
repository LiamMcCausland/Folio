/**
 * Middle pane showing parsed tasks for a task view (Today, Overdue, …).
 * Tasks are toggled and rescheduled in place; editing still happens in the
 * source Markdown line.
 */
import React, {useState} from 'react';
import {CalendarDays, FileText, PanelLeft, Search, Square, X} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import PanelResizeHandle from '../../components/PanelResizeHandle.jsx';

function dueLabel(task, today) {
  if (!task.due) return {text: 'No due date', className: 'due-badge muted'};
  if (task.due < today) return {text: 'Overdue · ' + task.due, className: 'due-badge overdue'};
  if (task.due === today) return {text: 'Today', className: 'due-badge today'};
  return {text: task.due, className: 'due-badge upcoming'};
}

export default function TaskListPanel({
  title,
  tasks,
  today,
  query,
  onQueryChange,
  onToggleTask,
  onSetDue,
  onOpenTask,
  onToggleSidebar,
  width,
  minWidth,
  maxWidth,
  onResize,
}) {
  const [localQuery, setLocalQuery] = useState('');
  const searchValue = query !== undefined ? query : localQuery;
  const setSearchValue = onQueryChange || setLocalQuery;
  const needle = searchValue.trim().toLowerCase();
  const visibleTasks = needle
    ? tasks.filter((task) => (task.text + ' ' + task.noteTitle + ' ' + task.due).toLowerCase().includes(needle))
    : tasks;
  const noteCountLabel = visibleTasks.length === 1 ? '1 task' : visibleTasks.length + ' tasks';

  return (
    <section className="note-list task-list-panel">
      <header className="list-heading">
        <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={onToggleSidebar} />
        <h2>{title}</h2>
      </header>

      <div className="search-field">
        <Search size={15} />
        <input
          aria-label="Search tasks"
          placeholder="Search tasks…"
          value={searchValue}
          onChange={(event) => setSearchValue(event.target.value)}
        />
        {searchValue && <IconButton icon={X} label="Clear task search" onClick={() => setSearchValue('')} />}
      </div>

      <div className="list-meta">
        <span>{noteCountLabel}</span>
        <span className="task-today-label"><CalendarDays size={11} /> {today}</span>
      </div>

      <div className="notes-scroll">
        {visibleTasks.map((task) => {
          const due = dueLabel(task, today);
          return (
            <div className="task-card" key={task.noteId + ':' + task.lineIndex}>
              <button
                type="button"
                className="task-check"
                role="checkbox"
                aria-checked={task.completed}
                aria-label={'Mark “' + (task.text || 'task') + '” done'}
                onClick={() => onToggleTask(task, !task.completed)}
              >
                <Square size={17} />
              </button>
              <div className="task-card-main">
                <button type="button" className="task-text" onClick={() => onOpenTask(task)}>
                  {task.text || 'Untitled task'}
                </button>
                <div className="task-card-meta">
                  <span className={due.className}>{due.text}</span>
                  <button type="button" className="task-source" onClick={() => onOpenTask(task)}>
                    <FileText size={11} />
                    {task.noteTitle}
                  </button>
                </div>
              </div>
              <input
                type="date"
                className="task-due-input"
                aria-label={'Due date for ' + (task.text || 'task')}
                value={task.due || ''}
                onChange={(event) => onSetDue(task, event.target.value)}
                onClick={(event) => event.stopPropagation()}
              />
            </div>
          );
        })}

        {!visibleTasks.length && (
          <div className="empty-list">
            <CalendarDays size={26} />
            <h3>{needle ? 'No matching tasks' : 'Nothing here right now'}</h3>
            <p>{needle ? 'Try a different search.' : 'Add a task in any note with - [ ] and optionally a 📅 YYYY-MM-DD due date.'}</p>
          </div>
        )}
      </div>

      <footer className="list-footer">
        Local workspace <span>Private by design</span>
      </footer>

      <PanelResizeHandle label="Resize note list" width={width} minWidth={minWidth} maxWidth={maxWidth} onResize={onResize} />
    </section>
  );
}
