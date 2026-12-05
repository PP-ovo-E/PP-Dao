import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { Check, GripVertical, Play } from "lucide-react";
import { useTranslation } from "../../i18n";
import { getTodoTitleLineCount } from "../../utils/text";
import { isUpdateTodo } from "./updateTodo";
import { UpdateTodoAction } from "./UpdateTodoAction";
import type { TodoItem } from "./types";
import "./TodoListItem.css";

export function TodoListItem({
  todo,
  isTodayMode,
  isActive,
  canReorder,
  isDragging,
  isDragOver,
  isEditing,
  titleDraft,
  onTitleDraftChange,
  onCommitEdit,
  onCancelEdit,
  onToggle,
  onStart,
  onDelete,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}: {
  todo: TodoItem;
  isTodayMode: boolean;
  isActive: boolean;
  canReorder: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  isEditing: boolean;
  titleDraft: string;
  onTitleDraftChange: (value: string) => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
  onToggle: (id: string) => void;
  onStart: (id: string) => void;
  onDelete: (id: string) => void;
  onDragStart: (event: ReactPointerEvent<HTMLButtonElement>, todoId: string) => void;
  onDragMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onDragEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onDragCancel: () => void;
}) {
  const t = useTranslation();
  const titleLineCount = getTodoTitleLineCount(todo.title);
  const [swipe, setSwipe] = useState(0);
  const swipeStart = useRef<{ x: number; base: number } | null>(null);

  return (
    <div
      className={[
        "todo-item",
        swipe < 0 ? "todo-item--swiped" : "",
        todo.completed ? "todo-item--done" : "",
        isActive ? "todo-item--active" : "",
        canReorder ? "todo-item--reorderable" : "",
        isDragging ? "todo-item--dragging" : "",
        isDragOver ? "todo-item--drag-over" : "",
        !isTodayMode ? "todo-item--readonly" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      role="listitem"
      data-todo-id={todo.id}
      onPointerDown={(event) => {
        if (!isTodayMode) {
          return;
        }
        // Let buttons (checkbox, delete) receive their own clicks.
        if ((event.target as HTMLElement).closest("button")) {
          return;
        }
        swipeStart.current = { x: event.clientX, base: swipe };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const start = swipeStart.current;
        if (!start) {
          return;
        }
        setSwipe(Math.min(0, start.base + event.clientX - start.x));
      }}
      onPointerUp={() => {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (start && swipe < -40) {
          setSwipe(-52);
        } else {
          setSwipe(0);
        }
      }}
      onPointerCancel={() => {
        swipeStart.current = null;
        setSwipe(0);
      }}
      style={
        {
          "--todo-title-min-height": `${titleLineCount * 19}px`,
          transition: swipeStart.current ? "none" : "transform 160ms ease",
        } as CSSProperties
      }
    >
      <button
        className="todo-check"
        type="button"
        aria-pressed={todo.completed}
        disabled={!isTodayMode}
        title={todo.completed ? t.todo.markIncomplete : t.todo.complete}
        aria-label={t.todo.actionOnTask(
          todo.completed ? t.todo.markIncomplete : t.todo.complete,
          todo.title,
        )}
        onClick={() => onToggle(todo.id)}
      >
        {todo.completed && <Check size={14} strokeWidth={2.5} />}
      </button>
      {isTodayMode && isEditing ? (
        <input
          className="todo-title-input"
          value={titleDraft}
          aria-label={t.todo.editTitle}
          autoFocus
          onChange={(event) => onTitleDraftChange(event.currentTarget.value)}
          onBlur={onCommitEdit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              onCommitEdit();
            }

            if (event.key === "Escape") {
              onCancelEdit();
            }
          }}
        />
      ) : isTodayMode ? (
        <span className="todo-title">{todo.title}</span>
      ) : (
        <span className="todo-title">{todo.title}</span>
      )}
      {isTodayMode && (
        <>
          {isUpdateTodo(todo) ? <UpdateTodoAction /> : <button
            className={["todo-start", isActive ? "todo-start--active" : ""]
              .filter(Boolean)
              .join(" ")}
            type="button"
            title={isActive ? t.todo.stop : t.todo.start}
            aria-label={t.todo.actionOnTask(
              isActive ? t.todo.stop : t.todo.start,
              todo.title,
            )}
            disabled={todo.completed}
            onClick={() => onStart(todo.id)}
          >
            <Play size={13} strokeWidth={2.4} />
            <span>{isActive ? t.todo.stop : t.todo.start}</span>
          </button>}
          <button
            className="todo-delete"
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            title={t.todo.delete}
            aria-label={t.todo.deleteTask(todo.title)}
            onClick={() => onDelete(todo.id)}
          >
            <span className="todo-delete__x" aria-hidden="true">×</span>
          </button>
          {canReorder && (
            <button
              className="todo-drag-handle"
              type="button"
              title={t.todo.reorder}
              aria-label={t.todo.reorderTask(todo.title)}
              disabled={isEditing}
              onPointerDown={(event) => onDragStart(event, todo.id)}
              onPointerMove={onDragMove}
              onPointerUp={onDragEnd}
              onPointerCancel={onDragCancel}
            >
              <GripVertical size={15} strokeWidth={2.4} />
            </button>
          )}
        </>
      )}
    </div>
  );
}
