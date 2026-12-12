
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

interface PerformanceRecommendation {
  id: string;
  title: string;
  description: string;
  priority: Priority;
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
        ["High", "Medium", "Low"].includes(
          action.priority as string
        ) &&
        typeof action.status === "string" &&
        [
          "Pending",
          "In Progress",
          "Completed",
          "Cancelled",
        ].includes(action.status as string) &&
        typeof action.dueDate === "string" &&
        typeof action.createdAt === "string" &&
        typeof action.updatedAt === "string"
      );
    });
  } catch {
    return [];
  }
}

function validDate(value: string): Date | null {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value: string): string {
  const date = validDate(value);

  return date ? date.toLocaleDateString() : "Not available";
}

function formatDays(days: number): string {
  if (!Number.isFinite(days)) return "Not available";

  if (days < 1) return "Less than 1 day";

  return `${days.toFixed(1)} days`;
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

function getCompletionDays(action: DecisionAction): number | null {
  if (action.status !== "Completed") return null;

  const created = validDate(action.createdAt);
  const updated = validDate(action.updatedAt);

  if (!created || !updated) return null;

  const difference =
    (updated.getTime() - created.getTime()) /
    (1000 * 60 * 60 * 24);

  return Math.max(0, difference);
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

function getPerformanceLabel(score: number): string {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 50) return "Needs Improvement";
  return "Low Performance";
}

function getPerformanceColor(score: number): string {
  if (score >= 90) return "#059669";
  if (score >= 75) return "#2563eb";
  if (score >= 50) return "#d97706";
  return "#dc2626";
}

function escapeCsv(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function exportPerformanceReport(
  actions: DecisionAction[],
  performanceScore: number,
  completionRate: number,
  executionRate: number,
  highPriorityCompletionRate: number,
  overdueCount: number,
  averageCompletionDays: number | null
): void {
  const rows = [
    ["Decision Action Performance Report"],
    ["Performance Score", `${performanceScore}%`],
    ["Completion Rate", `${completionRate}%`],
    ["Execution Rate", `${executionRate}%`],
    ["High Priority Completion Rate", `${highPriorityCompletionRate}%`],
    ["Overdue Actions", overdueCount],
    [
      "Average Completion Time",
      averageCompletionDays === null
        ? "Not available"
        : `${averageCompletionDays.toFixed(1)} days`,
    ],
    [],
    [
      "Action Title",
      "Priority",
      "Status",
      "Due Date",
      "Created At",
      "Updated At",
      "Completion Days",
      "Overdue",
    ],
    ...actions.map((action) => {
      const completionDays = getCompletionDays(action);

      return [
        action.title,
        action.priority,
        action.status,
        action.dueDate,
        action.createdAt,
        action.updatedAt,
        completionDays === null
          ? "Not completed"
          : completionDays.toFixed(1),
        isOverdue(action) ? "Yes" : "No",
      ];
    }),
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
  link.download = "decision-action-performance-report.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function buildRecommendations(
  total: number,
  completed: number,
  pending: number,
  inProgress: number,
  overdue: number,
  highPriorityTotal: number,
  highPriorityCompleted: number,
  averageCompletionDays: number | null
): PerformanceRecommendation[] {
  const recommendations: PerformanceRecommendation[] = [];

  if (total === 0) {
    return [
      {
        id: "no-actions",
        title: "Start tracking optimization actions",
        description:
          "Create actions in the Day 118 Action Tracker to begin measuring performance.",
        priority: "Medium",
      },
    ];
  }

  const completionRate = (completed / total) * 100;

  if (completionRate < 50) {
    recommendations.push({
      id: "low-completion",
      title: "Improve action completion",
      description:
        "Less than half of your recorded actions are completed. Review outstanding tasks and prioritize achievable next steps.",
      priority: "High",
    });
  } else if (completionRate < 80) {
    recommendations.push({
      id: "moderate-completion",
      title: "Increase completion consistency",
      description:
        "Your completion rate has room to improve. Review pending tasks regularly and close completed work promptly.",
      priority: "Medium",
    });
  }

  if (overdue > 0) {
    recommendations.push({
      id: "overdue",
      title: "Review overdue actions",
      description:
        `${overdue} unfinished action(s) are past their due date. Update their deadlines or work on the most important ones first.`,
      priority: "High",
    });
  }

  if (highPriorityTotal > 0) {
    const highRate =
      (highPriorityCompleted / highPriorityTotal) * 100;

    if (highRate < 70) {
      recommendations.push({
        id: "high-priority",
        title: "Focus on high-priority completion",
        description:
          "High-priority actions have a completion rate below 70%. Review these actions before spending time on lower-priority tasks.",
        priority: "High",
      });
    }
  }

  if (pending > inProgress && pending > 0) {
    recommendations.push({
      id: "pending-backlog",
      title: "Reduce the pending backlog",
      description:
        "There are more pending actions than in-progress actions. Select suitable pending tasks and move them into active work.",
      priority: "Medium",
    });
  }

  if (
    averageCompletionDays !== null &&
    averageCompletionDays > 14
  ) {
    recommendations.push({
      id: "completion-time",
      title: "Review action completion time",
      description:
        "Completed actions are taking more than 14 days on average. Consider breaking larger actions into smaller tasks.",
      priority: "Medium",
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: "positive-performance",
      title: "Maintain your current progress",
      description:
        "No major performance issues were detected by the dashboard rules. Continue updating action statuses and due dates.",
      priority: "Low",
    });
  }

  return recommendations;
}

function FurnitureRoomAssignmentOptimizationDecisionActionPerformance() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const actions = useMemo(() => {
    return readActions().sort((a, b) => {
      const aDate = validDate(a.updatedAt)?.getTime() ?? 0;
      const bDate = validDate(b.updatedAt)?.getTime() ?? 0;

      return bDate - aDate;
    });
  }, [refreshVersion]);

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



  const highPriorityActions = actions.filter(
    (action) => action.priority === "High"
  );

  const highPriorityTotal = highPriorityActions.length;

  const highPriorityCompleted = highPriorityActions.filter(
    (action) => action.status === "Completed"
  ).length;

  const highPriorityCompletionRate =
    highPriorityTotal > 0
      ? Math.round(
          (highPriorityCompleted / highPriorityTotal) * 100
        )
      : 0;

  const completionRate =
    total > 0 ? Math.round((completed / total) * 100) : 0;

  const executionRate =
    total > 0
      ? Math.round(((completed + inProgress) / total) * 100)
      : 0;

  const performanceScore =
    total > 0
      ? Math.round(
          ((completed + inProgress * 0.5) / total) * 100
        )
      : 0;

  const completionDurations = actions
    .map(getCompletionDays)
    .filter((value): value is number => value !== null);

  const averageCompletionDays =
    completionDurations.length > 0
      ? completionDurations.reduce((sum, value) => sum + value, 0) /
        completionDurations.length
      : null;

  const fastestAction = actions
    .filter((action) => getCompletionDays(action) !== null)
    .sort(
      (a, b) =>
        (getCompletionDays(a) ?? 0) -
        (getCompletionDays(b) ?? 0)
    )[0];

  const slowestAction = actions
    .filter((action) => getCompletionDays(action) !== null)
    .sort(
      (a, b) =>
        (getCompletionDays(b) ?? 0) -
        (getCompletionDays(a) ?? 0)
    )[0];

  const recommendations = useMemo(
    () =>
      buildRecommendations(
        total,
        completed,
        pending,
        inProgress,
        overdue,
        highPriorityTotal,
        highPriorityCompleted,
        averageCompletionDays
      ),
    [
      total,
      completed,
      pending,
      inProgress,
      overdue,
      highPriorityTotal,
      highPriorityCompleted,
      averageCompletionDays,
    ]
  );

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

  const refreshData = () => {
    setRefreshVersion((current) => current + 1);
  };

  const handleExport = () => {
    exportPerformanceReport(
      filteredActions,
      performanceScore,
      completionRate,
      executionRate,
      highPriorityCompletionRate,
      overdue,
      averageCompletionDays
    );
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
            Decision Action Performance
          </h2>
          <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
            Measure completion, execution, priorities, and action efficiency.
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
            onClick={handleExport}
          >
            Export Performance CSV
          </button>
        </div>
      </div>

      <div style={cardStyle}>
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
            <strong>Overall Performance Score</strong>
            <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
              Completed actions count fully and in-progress actions count half.
            </p>
          </div>

          <div style={{ textAlign: "right" }}>
            <h2
              style={{
                fontSize: "36px",
                margin: 0,
                color: getPerformanceColor(performanceScore),
              }}
            >
              {performanceScore}%
            </h2>
            <strong style={{ color: getPerformanceColor(performanceScore) }}>
              {getPerformanceLabel(performanceScore)}
            </strong>
          </div>
        </div>

        <div
          style={{
            height: "12px",
            background: "#e5e7eb",
            borderRadius: "20px",
            overflow: "hidden",
            marginTop: "18px",
          }}
        >
          <div
            style={{
              width: `${performanceScore}%`,
              height: "100%",
              background: getPerformanceColor(performanceScore),
              transition: "width 0.3s ease",
            }}
          />
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
          gap: "12px",
        }}
      >
        {[
          { label: "Total Actions", value: total },
          { label: "Completed", value: completed },
          { label: "Pending", value: pending },
          { label: "In Progress", value: inProgress },
          { label: "Cancelled", value: cancelled },
          { label: "Overdue", value: overdue },
        ].map((metric) => (
          <div key={metric.label} style={cardStyle}>
            <p
              style={{
                margin: 0,
                color: "#6b7280",
                fontSize: "13px",
              }}
            >
              {metric.label}
            </p>
            <h2 style={{ margin: "10px 0 0", fontSize: "28px" }}>
              {metric.value}
            </h2>
          </div>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: "12px",
        }}
      >
        {[
          {
            label: "Completion Rate",
            value: completionRate,
            description: "Completed actions divided by all actions.",
            color: "#059669",
          },
          {
            label: "Execution Rate",
            value: executionRate,
            description: "Completed and in-progress actions.",
            color: "#2563eb",
          },
          {
            label: "High Priority Completion",
            value: highPriorityCompletionRate,
            description: "Completed high-priority actions.",
            color: "#d97706",
          },
        ].map((metric) => (
          <div key={metric.label} style={cardStyle}>
            <strong>{metric.label}</strong>
            <h2 style={{ fontSize: "30px", margin: "12px 0" }}>
              {metric.value}%
            </h2>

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
                  width: `${metric.value}%`,
                  height: "100%",
                  background: metric.color,
                }}
              />
            </div>

            <p style={{ color: "#6b7280", fontSize: "13px" }}>
              {metric.description}
            </p>
          </div>
        ))}
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Completion Time Analysis</h3>

        <p style={{ color: "#6b7280", fontSize: "13px" }}>
          Completion time is calculated from the action's creation date to its
          latest updated date for actions currently marked Completed.
        </p>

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
              background: "#f9fafb",
              borderRadius: "9px",
            }}
          >
            <span style={{ color: "#6b7280", fontSize: "13px" }}>
              Average Completion Time
            </span>
            <h2 style={{ margin: "10px 0 0", fontSize: "24px" }}>
              {averageCompletionDays === null
                ? "N/A"
                : formatDays(averageCompletionDays)}
            </h2>
          </div>

          <div
            style={{
              padding: "14px",
              background: "#f9fafb",
              borderRadius: "9px",
            }}
          >
            <span style={{ color: "#6b7280", fontSize: "13px" }}>
              Fastest Completed Action
            </span>
            <h3 style={{ margin: "10px 0 4px", fontSize: "17px" }}>
              {fastestAction?.title || "N/A"}
            </h3>
            <span style={{ color: "#059669", fontSize: "13px" }}>
              {fastestAction
                ? formatDays(getCompletionDays(fastestAction) ?? 0)
                : "No completed actions"}
            </span>
          </div>

          <div
            style={{
              padding: "14px",
              background: "#f9fafb",
              borderRadius: "9px",
            }}
          >
            <span style={{ color: "#6b7280", fontSize: "13px" }}>
              Slowest Completed Action
            </span>
            <h3 style={{ margin: "10px 0 4px", fontSize: "17px" }}>
              {slowestAction?.title || "N/A"}
            </h3>
            <span style={{ color: "#d97706", fontSize: "13px" }}>
              {slowestAction
                ? formatDays(getCompletionDays(slowestAction) ?? 0)
                : "No completed actions"}
            </span>
          </div>
        </div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Performance Recommendations</h3>

        <p style={{ color: "#6b7280", fontSize: "13px" }}>
          Recommendations are generated using simple rules based on your saved
          action records.
        </p>

        <div style={{ display: "grid", gap: "12px" }}>
          {recommendations.map((recommendation) => (
            <div
              key={recommendation.id}
              style={{
                border: "1px solid #e5e7eb",
                borderLeft: `5px solid ${getPriorityColor(
                  recommendation.priority
                )}`,
                borderRadius: "9px",
                padding: "14px",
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
                <strong>{recommendation.title}</strong>
                <span
                  style={{
                    color: getPriorityColor(recommendation.priority),
                    fontWeight: 700,
                    fontSize: "13px",
                  }}
                >
                  {recommendation.priority} Priority
                </span>
              </div>

              <p style={{ color: "#4b5563", marginBottom: 0 }}>
                {recommendation.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Action Performance Explorer</h3>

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
            {filteredActions.map((action) => {
              const completionDays = getCompletionDays(action);
              const overdueAction = isOverdue(action);

              return (
                <div
                  key={action.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: "9px",
                    padding: "14px",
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
                      fontSize: "13px",
                      color: "#6b7280",
                    }}
                  >
                    <span
                      style={{
                        color: getStatusColor(action.status),
                        fontWeight: 700,
                      }}
                    >
                      {action.status}
                    </span>

                    <span>Due: {formatDate(action.dueDate)}</span>

                    <span>
                      Created: {formatDate(action.createdAt)}
                    </span>

                    {completionDays !== null && (
                      <span>
                        Completion: {formatDays(completionDays)}
                      </span>
                    )}

                    {overdueAction && (
                      <strong style={{ color: "#dc2626" }}>
                        Overdue
                      </strong>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p style={{ margin: 0, color: "#6b7280", fontSize: "12px" }}>
        Read-only performance dashboard. Data source: {STORAGE_KEY}.
        Performance figures are estimates based on saved dates and statuses.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionActionPerformance;
