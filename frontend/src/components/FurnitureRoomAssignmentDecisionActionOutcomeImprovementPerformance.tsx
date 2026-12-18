import { useMemo, useState } from "react";

type Priority = "High" | "Medium" | "Low";

type TaskStatus =
  | "Pending"
  | "In Progress"
  | "Completed"
  | "Cancelled";

interface ImprovementTask {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  sourceOutcomeId: string;
  createdAt: string;
  updatedAt: string;
}

const TASKS_KEY =
  "interior-ai-room-optimization-outcome-improvement-tasks";

const styles = {
  page: {
    width: "100%",
    padding: "24px",
    boxSizing: "border-box" as const,
    color: "#1f2937",
    fontFamily: "Arial, sans-serif",
  },
  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "18px",
    marginBottom: "16px",
  },
  heading: {
    fontSize: "24px",
    fontWeight: 700,
    margin: "0 0 8px",
  },
  subheading: {
    fontSize: "17px",
    fontWeight: 700,
    margin: "0 0 14px",
  },
  muted: {
    color: "#6b7280",
    fontSize: "13px",
  },
  input: {
    width: "100%",
    padding: "10px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    boxSizing: "border-box" as const,
    fontSize: "14px",
  },
  button: {
    padding: "9px 13px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    background: "#ffffff",
    color: "#374151",
    cursor: "pointer",
    fontWeight: 600,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
    gap: "12px",
  },
  metric: {
    background: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    padding: "14px",
  },
  barBackground: {
    width: "100%",
    height: "11px",
    background: "#e5e7eb",
    borderRadius: "20px",
    overflow: "hidden",
    marginTop: "7px",
  },
  task: {
    border: "1px solid #e5e7eb",
    borderRadius: "9px",
    padding: "13px",
    marginTop: "10px",
  },
};

function readTasks(): ImprovementTask[] {
  try {
    const saved = localStorage.getItem(TASKS_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is ImprovementTask => {
      return (
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.description === "string" &&
        ["High", "Medium", "Low"].includes(item.priority) &&
        ["Pending", "In Progress", "Completed", "Cancelled"].includes(
          item.status
        )
      );
    });
  } catch {
    return [];
  }
}

function formatDate(value: string): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString();
}

function exportCSV(tasks: ImprovementTask[]) {
  const headers = [
    "Title",
    "Description",
    "Priority",
    "Status",
    "Source Outcome ID",
    "Created At",
    "Updated At",
  ];

  const rows = tasks.map((task) => [
    task.title,
    task.description,
    task.priority,
    task.status,
    task.sourceOutcomeId,
    task.createdAt,
    task.updatedAt,
  ]);

  const csv = [headers, ...rows]
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "day-125-improvement-performance.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function MetricCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string | number;
  description?: string;
}) {
  return (
    <div style={styles.metric}>
      <div style={styles.muted}>{label}</div>
      <div style={{ fontSize: "25px", fontWeight: 700, marginTop: "6px" }}>
        {value}
      </div>
      {description && (
        <div style={{ ...styles.muted, marginTop: "5px" }}>
          {description}
        </div>
      )}
    </div>
  );
}

function ProgressRow({
  label,
  count,
  total,
}: {
  label: string;
  count: number;
  total: number;
}) {
  const percentage =
    total > 0 ? Math.round((count / total) * 100) : 0;

  return (
    <div style={{ marginBottom: "15px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "10px",
          fontSize: "14px",
        }}
      >
        <strong>{label}</strong>
        <span>
          {count} ({percentage}%)
        </span>
      </div>

      <div style={styles.barBackground}>
        <div
          style={{
            height: "100%",
            width: `${percentage}%`,
            background: "#2563eb",
            borderRadius: "20px",
          }}
        />
      </div>
    </div>
  );
}

export default function FurnitureRoomAssignmentDecisionActionOutcomeImprovementPerformance() {
  const [tasks, setTasks] = useState<ImprovementTask[]>(readTasks);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const total = tasks.length;

  const pending = tasks.filter(
    (task) => task.status === "Pending"
  ).length;

  const inProgress = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const completed = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const cancelled = tasks.filter(
    (task) => task.status === "Cancelled"
  ).length;

  const activeTasks = total - cancelled;

  const completionRate =
    activeTasks > 0
      ? Math.round((completed / activeTasks) * 100)
      : 0;

  const performanceScore =
    activeTasks > 0
      ? Math.round(
          ((completed + inProgress * 0.5) / activeTasks) * 100
        )
      : 0;

  const highPriority = tasks.filter(
    (task) => task.priority === "High"
  ).length;

  const mediumPriority = tasks.filter(
    (task) => task.priority === "Medium"
  ).length;

  const lowPriority = tasks.filter(
    (task) => task.priority === "Low"
  ).length;

  const highPriorityCompleted = tasks.filter(
    (task) =>
      task.priority === "High" && task.status === "Completed"
  ).length;

  const highPriorityOpen = tasks.filter(
    (task) =>
      task.priority === "High" &&
      task.status !== "Completed" &&
      task.status !== "Cancelled"
  ).length;

  const highPriorityCompletionRate =
    highPriority > 0
      ? Math.round((highPriorityCompleted / highPriority) * 100)
      : 0;

  const filteredTasks = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    return tasks
      .filter((task) => {
        const matchesSearch =
          !searchText ||
          task.title.toLowerCase().includes(searchText) ||
          task.description.toLowerCase().includes(searchText);

        const matchesStatus =
          statusFilter === "All" || task.status === statusFilter;

        const matchesPriority =
          priorityFilter === "All" || task.priority === priorityFilter;

        return matchesSearch && matchesStatus && matchesPriority;
      })
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() -
          new Date(a.updatedAt).getTime()
      );
  }, [tasks, search, statusFilter, priorityFilter]);

  const recentTasks = useMemo(() => {
    return [...tasks]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() -
          new Date(a.updatedAt).getTime()
      )
      .slice(0, 5);
  }, [tasks]);

  function refreshData() {
    setTasks(readTasks());
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h2 style={styles.heading}>
          Improvement Performance Dashboard
        </h2>

        <p style={styles.muted}>
          Monitor improvement task completion, priority distribution,
          progress, and recent activity.
        </p>

        <button style={styles.button} onClick={refreshData}>
          Refresh Dashboard Data
        </button>
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Overall Performance</h3>

        <div style={styles.grid}>
          <MetricCard label="Total Tasks" value={total} />
          <MetricCard label="Pending" value={pending} />
          <MetricCard label="In Progress" value={inProgress} />
          <MetricCard label="Completed" value={completed} />
          <MetricCard label="Cancelled" value={cancelled} />
          <MetricCard
            label="Completion Rate"
            value={`${completionRate}%`}
          />
        </div>

        <div style={{ marginTop: "20px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <strong>Improvement Performance Score</strong>
            <strong style={{ fontSize: "24px" }}>
              {performanceScore}/100
            </strong>
          </div>

          <div style={{ ...styles.barBackground, height: "15px" }}>
            <div
              style={{
                height: "100%",
                width: `${performanceScore}%`,
                background: "#2563eb",
                borderRadius: "20px",
              }}
            />
          </div>

          <p style={styles.muted}>
            Score formula: Completed tasks count as 1 point and
            In Progress tasks count as 0.5 points. Cancelled tasks
            are excluded from the calculation.
          </p>
        </div>
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Task Status Breakdown</h3>

        <ProgressRow label="Pending" count={pending} total={activeTasks} />
        <ProgressRow
          label="In Progress"
          count={inProgress}
          total={activeTasks}
        />
        <ProgressRow
          label="Completed"
          count={completed}
          total={activeTasks}
        />
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Priority Breakdown</h3>

        <div style={styles.grid}>
          <MetricCard label="High Priority" value={highPriority} />
          <MetricCard label="Medium Priority" value={mediumPriority} />
          <MetricCard label="Low Priority" value={lowPriority} />
          <MetricCard
            label="Open High Priority"
            value={highPriorityOpen}
            description="Not completed or cancelled"
          />
        </div>

        <div style={{ marginTop: "18px" }}>
          <strong>High Priority Completion Rate</strong>
          <ProgressRow
            label="High priority tasks completed"
            count={highPriorityCompleted}
            total={highPriority}
          />
          <p style={styles.muted}>
            High priority completion rate: {highPriorityCompletionRate}%.
            Cancelled high-priority tasks remain in the denominator.
          </p>
        </div>
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Recent Task Activity</h3>

        {recentTasks.length === 0 ? (
          <p>No improvement tasks are available yet.</p>
        ) : (
          recentTasks.map((task) => (
            <div key={task.id} style={styles.task}>
              <strong>{task.title}</strong>

              <p style={styles.muted}>
                Priority: {task.priority} | Status: {task.status}
              </p>

              <p style={styles.muted}>
                Last updated: {formatDate(task.updatedAt)}
              </p>
            </div>
          ))
        )}
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Improvement Task Explorer</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          <input
            style={styles.input}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks..."
          />

          <select
            style={styles.input}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <select
            style={styles.input}
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        <button
          style={styles.button}
          onClick={() => exportCSV(filteredTasks)}
        >
          Export Filtered Tasks to CSV
        </button>

        <p style={styles.muted}>
          Showing {filteredTasks.length} of {total} tasks.
        </p>

        {filteredTasks.length === 0 ? (
          <p>No tasks match the selected filters.</p>
        ) : (
          filteredTasks.map((task) => (
            <div key={task.id} style={styles.task}>
              <strong>{task.title}</strong>

              <p style={{ margin: "7px 0" }}>
                {task.description}
              </p>

              <p style={styles.muted}>
                Priority: {task.priority} | Status: {task.status}
              </p>

              <p style={styles.muted}>
                Created: {formatDate(task.createdAt)}
              </p>

              <p style={styles.muted}>
                Updated: {formatDate(task.updatedAt)}
              </p>
            </div>
          ))
        )}
      </div>

      <p style={styles.muted}>
        This dashboard reads tasks from browser localStorage. It is
        read-only and does not update or delete tasks. Performance
        calculations are simple progress indicators, not an AI evaluation.
        Clearing browser site data may remove locally stored tasks.
      </p>
    </div>
  );
}