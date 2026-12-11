import { PriorityBadge, StatusBadge } from "../common/Badge";
import AvatarGroup from "../common/AvatarGroup";

const TaskListView = ({ tasks, onSelectTask }) => {
  return (
    <div className="card overflow-x-auto p-0">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr className="text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
            <th className="px-4 py-3">Task</th>
            <th className="px-4 py-3">Project</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Points</th>
            <th className="px-4 py-3">Assignees</th>
            <th className="px-4 py-3">Due Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {tasks.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                No tasks match the active filters
              </td>
            </tr>
          ) : (
            tasks.map((task) => {
              const isOverdue =
                task.status !== "Done" &&
                task.dueDate &&
                new Date(task.dueDate) < new Date();
              return (
                <tr
                  key={task._id}
                  onClick={() => onSelectTask(task)}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="px-4 py-3 font-medium text-slate-900 max-w-xs truncate">
                    {task.title}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {task.projectId?.key || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={task.status} />
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                    {task.storyPoints ?? 0}
                  </td>
                  <td className="px-4 py-3">
                    <AvatarGroup
                      users={
                        task.assignees?.length
                          ? task.assignees
                          : task.assigneeId
                          ? [task.assigneeId]
                          : []
                      }
                    />
                  </td>
                  <td
                    className={`px-4 py-3 text-xs font-medium ${
                      isOverdue ? "text-rose-600" : "text-slate-600"
                    }`}
                  >
                    {task.dueDate
                      ? new Date(task.dueDate).toLocaleDateString()
                      : "-"}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

export default TaskListView;
