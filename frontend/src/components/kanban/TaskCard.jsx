import { LuCalendar, LuSquareCheck, LuPaperclip, LuClock } from "react-icons/lu";
import { PriorityBadge } from "../common/Badge";
import Progress from "../common/Progress";
import AvatarGroup from "../common/AvatarGroup";

const TaskCard = ({ task, canDrag, onDragStart, onClick }) => {
  const isOverdue =
    task.status !== "Done" &&
    task.dueDate &&
    new Date(task.dueDate) < new Date();

  const subtasksDone = (task.subtasks || []).filter((s) => s.completed).length;
  const subtasksTotal = (task.subtasks || []).length;

  return (
    <div
      draggable={canDrag}
      onDragStart={(e) => onDragStart?.(e, task)}
      onClick={() => onClick(task)}
      className={`bg-white rounded-xl border p-3.5 shadow-2xs hover:shadow-md transition-all cursor-pointer space-y-2.5 ${
        isOverdue ? "border-rose-200" : "border-slate-200/80"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {task.projectId && (
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white shrink-0"
              style={{ backgroundColor: task.projectId.color || "#2563EB" }}
            >
              {task.projectId.key}
            </span>
          )}
          <PriorityBadge priority={task.priority} />
        </div>
        <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
          {task.storyPoints ?? 0} pts
        </span>
      </div>

      <h4 className="text-sm font-semibold text-slate-900 line-clamp-2">
        {task.title}
      </h4>

      {task.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {subtasksTotal > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <LuSquareCheck /> {subtasksDone}/{subtasksTotal}
            </span>
            <span>{task.progress ?? 0}%</span>
          </div>
          <Progress progress={task.progress} status={task.status} />
        </div>
      )}

      <div className="flex items-center justify-between pt-1 border-t border-slate-100">
        <AvatarGroup
          users={
            task.assignees?.length
              ? task.assignees
              : task.assigneeId
              ? [task.assigneeId]
              : []
          }
          maxVisible={3}
        />

        <div className="flex items-center gap-2 text-[11px]">
          {task.attachments?.length > 0 && (
            <span className="inline-flex items-center gap-0.5 text-slate-500">
              <LuPaperclip /> {task.attachments.length}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              isOverdue ? "text-rose-600" : "text-slate-500"
            }`}
          >
            {isOverdue ? <LuClock /> : <LuCalendar />}
            {task.dueDate
              ? new Date(task.dueDate).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })
              : "-"}
          </span>
        </div>
      </div>
    </div>
  );
};

export default TaskCard;
