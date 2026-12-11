
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

type Priority = "High" | "Medium" | "Low";

type ActionStatus =
  | "Pending"
  | "In Progress"
  | "Completed"
  | "Cancelled";

interface DecisionAction {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  status: ActionStatus;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY =
  "interior-ai-room-optimization-decision-actions";

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: "12px",
  padding: "18px",
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  border: "1px solid #d1d5db",
  borderRadius: "8px",
  background: "#ffffff",
  color: "#111827",
};

const buttonStyle: CSSProperties = {
  padding: "10px 14px",
  border: "none",
  borderRadius: "8px",
  fontWeight: 600,
  cursor: "pointer",
};

function readActions(): DecisionAction[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is DecisionAction => {
      if (typeof item !== "object" || item === null) {
        return false;
      }

      const action = item as Record<string, unknown>;

      return (
        typeof action.id === "string" &&
        typeof action.title === "string" &&
        typeof action.description === "string" &&
        typeof action.priority === "string" &&
        typeof action.status === "string" &&
        typeof action.dueDate === "string" &&
        typeof action.createdAt === "string" &&
        typeof action.updatedAt === "string"
      );
    });
  } catch {
    return [];
  }
}

function formatDate(value: string): string {
  if (!value) return "Not set";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return date.toLocaleDateString();
}

function isOverdue(action: DecisionAction): boolean {
  if (
    !action.dueDate ||
    action.status === "Completed" ||
    action.status === "Cancelled"
  ) {
    return false;
  }

  const dueDate = new Date(`${action.dueDate}T23:59:59`);

  return (
    !Number.isNaN(dueDate.getTime()) &&
    dueDate.getTime() < Date.now()
  );
}

function getPriorityColor(priority: Priority): string {
  if (priority === "High") return "#dc2626";
  if (priority === "Medium") return "#d97706";
  return "#059669";
}

function getStatusColor(status: ActionStatus): string {
  switch (status) {
    case "Completed":
      return "#059669";
    case "In Progress":
      return "#2563eb";
    case "Cancelled":
      return "#6b7280";
    default:
      return "#d97706";
  }
}

function escapeCsv(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function exportAnalytics(actions: DecisionAction[]): void {
  const rows = [
    [
      "Action Title",
      "Description",
      "Priority",
      "Status",
      "Due Date",
      "Created At",
      "Updated At",
      "Overdue",
    ],
    ...actions.map((action) => [
      action.title,
      action.description,
      action.priority,
      action.status,
      action.dueDate,
      action.createdAt,
      action.updatedAt,
      isOverdue(action) ? "Yes" : "No",
    ]),
  ];

  const csv = rows
    .map((row) => row.map(escapeCsv).join(","))
    .join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "decision-action-analytics.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function FurnitureRoomAssignmentOptimizationDecisionActionAnalytics() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const actions = useMemo(() => {
    return readActions().sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() -
        new Date(a.updatedAt).getTime()
    );
  }, [refreshVersion]);

  const filteredActions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return actions.filter((action) => {
      const matchesSearch =
        !query ||
        action.title.toLowerCase().includes(query) ||
        action.description.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" || action.status === statusFilter;

      const matchesPriority =
        priorityFilter === "All" ||
        action.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [actions, search, statusFilter, priorityFilter]);

  const total = actions.length;

  const pending = actions.filter(
    (action) => action.status === "Pending"
  ).length;

  const inProgress = actions.filter(
    (action) => action.status === "In Progress"
  ).length;

  const completed = actions.filter(
    (action) => action.status === "Completed"
  ).length;

  const cancelled = actions.filter(
    (action) => action.status === "Cancelled"
  ).length;

  const overdue = actions.filter(isOverdue).length;

  const activeActions = pending + inProgress;

  const highPriority = actions.filter(
    (action) =>
      action.priority === "High" &&
      action.status !== "Completed" &&
      action.status !== "Cancelled"
  ).length;

  const completionRate =
    total > 0 ? Math.round((completed / total) * 100) : 0;

  const performanceScore =
    total > 0
      ? Math.round(
          ((completed + inProgress * 0.5) / total) * 100
        )
      : 0;

  const priorityCounts: Record<Priority, number> = {
    High: actions.filter((action) => action.priority === "High").length,
    Medium: actions.filter((action) => action.priority === "Medium")
      .length,
    Low: actions.filter((action) => action.priority === "Low").length,
  };

  const statusCounts: Record<ActionStatus, number> = {
    Pending: pending,
    "In Progress": inProgress,
    Completed: completed,
    Cancelled: cancelled,
  };

  const recentlyUpdated = actions.slice(0, 8);

  const oldestPending = actions
    .filter((action) => action.status === "Pending")
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() -
        new Date(b.createdAt).getTime()
    )
    .slice(0, 5);

  const refreshData = () => {
    setRefreshVersion((current) => current + 1);
  };

  return (
    <div
      style={{
        padding: "24px",
        background: "#f9fafb",
        color: "#111827",
        borderRadius: "16px",
        display: "flex",
        flexDirection: "column",
        gap: "22px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "24px" }}>
            Decision Action Analytics
          </h2>
          <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
            Analyze action progress, completion, priorities, and delays.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            style={{
              ...buttonStyle,
              background: "#2563eb",
              color: "#ffffff",
            }}
            onClick={refreshData}
          >
            Refresh Data
          </button>

          <button
            type="button"
            style={{
              ...buttonStyle,
              background: "#059669",
              color: "#ffffff",
            }}
            onClick={() => exportAnalytics(filteredActions)}
          >
            Export CSV
          </button>
        </div>
      </div>

      <div
        style={{
          ...cardStyle,
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div>
          <strong>Analytics Overview</strong>
          <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
            Data is read from your Day 118 Decision Action Tracker.
          </p>
        </div>

        <span style={{ color: "#6b7280", fontSize: "13px" }}>
          Last refreshed: {new Date().toLocaleTimeString()}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "12px",
        }}
      >
        {[
          { label: "Total Actions", value: total },
          { label: "Pending", value: pending },
          { label: "In Progress", value: inProgress },
          { label: "Completed", value: completed },
          { label: "Cancelled", value: cancelled },
          { label: "Overdue", value: overdue },
          { label: "Active High Priority", value: highPriority },
        ].map((item) => (
          <div key={item.label} style={cardStyle}>
            <p
              style={{
                margin: 0,
                color: "#6b7280",
                fontSize: "13px",
              }}
            >
              {item.label}
            </p>
            <h2 style={{ margin: "10px 0 0", fontSize: "28px" }}>
              {item.value}
            </h2>
          </div>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "12px",
        }}
      >
        <div style={cardStyle}>
          <strong>Completion Rate</strong>
          <h2 style={{ fontSize: "30px", margin: "12px 0" }}>
            {completionRate}%
          </h2>

          <div
            style={{
              height: "10px",
              background: "#e5e7eb",
              borderRadius: "20px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${completionRate}%`,
                background: "#059669",
              }}
            />
          </div>

          <p style={{ color: "#6b7280", fontSize: "13px" }}>
            Completed actions divided by total actions.
          </p>
        </div>

        <div style={cardStyle}>
          <strong>Performance Score</strong>
          <h2 style={{ fontSize: "30px", margin: "12px 0" }}>
            {performanceScore}%
          </h2>

          <div
            style={{
              height: "10px",
              background: "#e5e7eb",
              borderRadius: "20px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${performanceScore}%`,
                background: "#2563eb",
              }}
            />
          </div>

          <p style={{ color: "#6b7280", fontSize: "13px" }}>
            Completed actions count fully and in-progress actions count half.
          </p>
        </div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Status Distribution</h3>

        {(Object.keys(statusCounts) as ActionStatus[]).map((status) => {
          const count = statusCounts[status];
          const percentage =
            total > 0 ? Math.round((count / total) * 100) : 0;

          return (
            <div key={status} style={{ marginBottom: "16px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "6px",
                }}
              >
                <strong>{status}</strong>
                <span>
                  {count} ({percentage}%)
                </span>
              </div>

              <div
                style={{
                  height: "9px",
                  background: "#e5e7eb",
                  borderRadius: "20px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${percentage}%`,
                    background: getStatusColor(status),
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Priority Distribution</h3>

        {(["High", "Medium", "Low"] as Priority[]).map((priority) => {
          const count = priorityCounts[priority];
          const percentage =
            total > 0 ? Math.round((count / total) * 100) : 0;

          return (
            <div key={priority} style={{ marginBottom: "16px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "6px",
                }}
              >
                <strong>{priority}</strong>
                <span>
                  {count} ({percentage}%)
                </span>
              </div>

              <div
                style={{
                  height: "9px",
                  background: "#e5e7eb",
                  borderRadius: "20px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${percentage}%`,
                    background: getPriorityColor(priority),
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Attention Required</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "12px",
          }}
        >
          <div
            style={{
              padding: "14px",
              borderRadius: "9px",
              background: "#fee2e2",
            }}
          >
            <strong style={{ color: "#991b1b" }}>Overdue Actions</strong>
            <h2 style={{ margin: "8px 0", color: "#991b1b" }}>
              {overdue}
            </h2>
            <span style={{ color: "#7f1d1d", fontSize: "13px" }}>
              Unfinished actions past their due date.
            </span>
          </div>

          <div
            style={{
              padding: "14px",
              borderRadius: "9px",
              background: "#fef3c7",
            }}
          >
            <strong style={{ color: "#92400e" }}>
              High Priority Actions
            </strong>
            <h2 style={{ margin: "8px 0", color: "#92400e" }}>
              {highPriority}
            </h2>
            <span style={{ color: "#78350f", fontSize: "13px" }}>
              High-priority actions not yet completed or cancelled.
            </span>
          </div>

          <div
            style={{
              padding: "14px",
              borderRadius: "9px",
              background: "#dbeafe",
            }}
          >
            <strong style={{ color: "#1e40af" }}>
              Active Actions
            </strong>
            <h2 style={{ margin: "8px 0", color: "#1e40af" }}>
              {activeActions}
            </h2>
            <span style={{ color: "#1e3a8a", fontSize: "13px" }}>
              Pending and in-progress actions.
            </span>
          </div>
        </div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Oldest Pending Actions</h3>

        {oldestPending.length === 0 ? (
          <p style={{ color: "#6b7280" }}>
            There are no pending actions.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {oldestPending.map((action) => (
              <div
                key={action.id}
                style={{
                  padding: "12px",
                  border: "1px solid #e5e7eb",
                  borderRadius: "8px",
                }}
              >
                <strong>{action.title}</strong>
                <p style={{ margin: "6px 0", color: "#6b7280" }}>
                  Created: {formatDate(action.createdAt)}
                </p>
                <span
                  style={{
                    color: getPriorityColor(action.priority),
                    fontWeight: 700,
                    fontSize: "13px",
                  }}
                >
                  {action.priority} Priority
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Recent Action Activity</h3>

        {recentlyUpdated.length === 0 ? (
          <p style={{ color: "#6b7280" }}>
            No action activity is available yet.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {recentlyUpdated.map((action) => (
              <div
                key={action.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                  padding: "12px",
                  background: "#f9fafb",
                  borderRadius: "8px",
                }}
              >
                <div>
                  <strong>{action.title}</strong>
                  <p
                    style={{
                      margin: "5px 0 0",
                      color: "#6b7280",
                      fontSize: "13px",
                    }}
                  >
                    Updated: {formatDate(action.updatedAt)}
                  </p>
                </div>

                <span
                  style={{
                    color: getStatusColor(action.status),
                    fontWeight: 700,
                    fontSize: "13px",
                  }}
                >
                  {action.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Action Explorer</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          <input
            style={inputStyle}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search actions..."
          />

          <select
            style={inputStyle}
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
            style={inputStyle}
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        <p style={{ color: "#6b7280", fontSize: "13px" }}>
          Showing {filteredActions.length} of {total} actions.
        </p>

        {filteredActions.length === 0 ? (
          <p style={{ color: "#6b7280" }}>
            No actions match the selected filters.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {filteredActions.map((action) => (
              <div
                key={action.id}
                style={{
                  padding: "14px",
                  border: "1px solid #e5e7eb",
                  borderRadius: "9px",
                  background: "#ffffff",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "8px",
                  }}
                >
                  <strong>{action.title}</strong>

                  <span
                    style={{
                      color: getPriorityColor(action.priority),
                      fontWeight: 700,
                      fontSize: "13px",
                    }}
                  >
                    {action.priority} Priority
                  </span>
                </div>

                {action.description && (
                  <p style={{ color: "#6b7280", margin: "7px 0" }}>
                    {action.description}
                  </p>
                )}

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "12px",
                    color: "#6b7280",
                    fontSize: "13px",
                  }}
                >
                  <span>Status: {action.status}</span>
                  <span>Due: {formatDate(action.dueDate)}</span>
                  <span>Created: {formatDate(action.createdAt)}</span>
                  {isOverdue(action) && (
                    <strong style={{ color: "#dc2626" }}>
                      Overdue
                    </strong>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p style={{ margin: 0, color: "#6b7280", fontSize: "12px" }}>
        Read-only analytics. Source: {STORAGE_KEY}. Changes must be made in
        the Day 118 Decision Action Tracker.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionActionAnalytics;
