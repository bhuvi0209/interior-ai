
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

type Priority = "High" | "Medium" | "Low";
type DecisionStatus =
  | "Pending"
  | "In Progress"
  | "Completed"
  | "Rejected";

interface Decision {
  id: string;
  title: string;
  description?: string;
  category?: string;
  priority: Priority;
  status: DecisionStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface DecisionSnapshot {
  id: string;
  title: string;
  createdAt: string;
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  rejected: number;
  high: number;
  medium: number;
  low: number;
  performanceScore: number;
  decisions: Decision[];
}

interface Insight {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  category: string;
}

const HISTORY_KEY = "interior-ai-room-optimization-decision-history";

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: "12px",
  padding: "18px",
};

const buttonStyle: CSSProperties = {
  border: "none",
  borderRadius: "8px",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 600,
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

function readSnapshots(): DecisionSnapshot[] {
  try {
    const saved = localStorage.getItem(HISTORY_KEY);

    if (!saved) {
      return [];
    }

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item): item is DecisionSnapshot => {
      return (
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.createdAt === "string" &&
        Array.isArray(item.decisions)
      );
    });
  } catch {
    return [];
  }
}

function formatDate(value: string): string {
  if (!value) {
    return "Unknown date";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleDateString();
}

function getAgeInDays(value: string): number {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 0;
  }

  return Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))
  );
}

function escapeCsv(value: unknown): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: string[][], filename: string): void {
  const csv = rows.map((row) => row.map(escapeCsv).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

function getPriorityColor(priority: Priority): string {
  if (priority === "High") return "#dc2626";
  if (priority === "Medium") return "#d97706";
  return "#059669";
}

function getStatusCount(
  decisions: Decision[],
  status: DecisionStatus
): number {
  return decisions.filter((decision) => decision.status === status).length;
}

function buildInsights(
  decisions: Decision[],
  snapshots: DecisionSnapshot[]
): Insight[] {
  const insights: Insight[] = [];

  const pending = decisions.filter(
    (decision) => decision.status === "Pending"
  );

  const highPending = pending.filter(
    (decision) => decision.priority === "High"
  );

  const oldPending = pending.filter(
    (decision) => getAgeInDays(decision.createdAt) >= 7
  );

  const rejected = decisions.filter(
    (decision) => decision.status === "Rejected"
  );

  const completed = decisions.filter(
    (decision) => decision.status === "Completed"
  );

  const categoryCounts = new Map<string, number>();

  decisions.forEach((decision) => {
    const category = decision.category?.trim() || "Uncategorized";
    categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
  });

  if (highPending.length > 0) {
    insights.push({
      id: "high-pending",
      title: "High-priority decisions need attention",
      description: `${highPending.length} high-priority decision(s) are still pending. Review these before lower-priority tasks.`,
      priority: "High",
      category: "Priority",
    });
  }

  if (oldPending.length > 0) {
    insights.push({
      id: "old-pending",
      title: "Pending decisions may be delayed",
      description: `${oldPending.length} pending decision(s) are at least 7 days old. Review whether they should be updated or completed.`,
      priority: "High",
      category: "Follow-up",
    });
  }

  if (rejected.length >= 3) {
    insights.push({
      id: "rejected-decisions",
      title: "Review rejected decisions",
      description: `${rejected.length} decisions are marked rejected. Check whether the reasons reveal a repeated planning issue.`,
      priority: "Medium",
      category: "Review",
    });
  }

  const repeatedCategories = Array.from(categoryCounts.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1]);

  repeatedCategories.forEach(([category, count]) => {
    insights.push({
      id: `category-${category}`,
      title: `Repeated activity in ${category}`,
      description: `${count} decisions belong to this category. Check whether they can be grouped into a single action plan.`,
      priority: count >= 5 ? "High" : "Medium",
      category,
    });
  });

  if (decisions.length > 0 && completed.length === decisions.length) {
    insights.push({
      id: "all-completed",
      title: "All recorded decisions are completed",
      description:
        "There are no pending, in-progress, or rejected decisions in the latest available decision data.",
      priority: "Low",
      category: "Achievement",
    });
  } else if (decisions.length > 0 && pending.length === 0) {
    insights.push({
      id: "no-pending",
      title: "No pending decisions",
      description:
        "Every recorded decision has moved out of Pending status. Review in-progress items to keep work moving.",
      priority: "Low",
      category: "Progress",
    });
  }

  if (snapshots.length === 0) {
    insights.push({
      id: "no-history",
      title: "No decision history found",
      description:
        "Save a decision history snapshot from the Day 115 archive to start generating insights.",
      priority: "Medium",
      category: "Getting started",
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: "healthy",
      title: "No major issues detected",
      description:
        "The available decision history does not currently show any of the dashboard's attention rules.",
      priority: "Low",
      category: "Overview",
    });
  }

  return insights;
}

function FurnitureRoomAssignmentOptimizationDecisionInsights() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const snapshots = useMemo(() => {
    return readSnapshots().sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );
  }, [refreshVersion]);

  const latestSnapshot = snapshots[0];

  // Use the newest recorded version of each decision across all snapshots.
  const decisions = useMemo(() => {
    const latestById = new Map<string, Decision>();

    snapshots.forEach((snapshot) => {
      snapshot.decisions.forEach((decision) => {
        if (
          !decision ||
          typeof decision.id !== "string" ||
          typeof decision.title !== "string"
        ) {
          return;
        }

        const existing = latestById.get(decision.id);

        const existingTime = existing
          ? new Date(existing.updatedAt || existing.createdAt).getTime()
          : -1;

        const currentTime = new Date(
          decision.updatedAt || decision.createdAt
        ).getTime();

        if (!existing || currentTime >= existingTime) {
          latestById.set(decision.id, decision);
        }
      });
    });

    return Array.from(latestById.values());
  }, [snapshots]);

  const insights = useMemo(
    () => buildInsights(decisions, snapshots),
    [decisions, snapshots]
  );

  const categories = useMemo(() => {
    return Array.from(
      new Set(
        decisions.map(
          (decision) => decision.category?.trim() || "Uncategorized"
        )
      )
    ).sort();
  }, [decisions]);

  const filteredDecisions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return decisions.filter((decision) => {
      const category = decision.category?.trim() || "Uncategorized";

      const matchesSearch =
        !query ||
        decision.title.toLowerCase().includes(query) ||
        (decision.description || "").toLowerCase().includes(query) ||
        category.toLowerCase().includes(query);

      const matchesPriority =
        priorityFilter === "All" || decision.priority === priorityFilter;

      const matchesStatus =
        statusFilter === "All" || decision.status === statusFilter;

      const matchesCategory =
        categoryFilter === "All" || category === categoryFilter;

      return (
        matchesSearch &&
        matchesPriority &&
        matchesStatus &&
        matchesCategory
      );
    });
  }, [decisions, search, priorityFilter, statusFilter, categoryFilter]);

  const total = decisions.length;
  const pending = getStatusCount(decisions, "Pending");
  const inProgress = getStatusCount(decisions, "In Progress");
  const completed = getStatusCount(decisions, "Completed");
  const rejected = getStatusCount(decisions, "Rejected");

  const highPriorityPending = decisions.filter(
    (decision) =>
      decision.priority === "High" && decision.status === "Pending"
  ).length;

  const completionRate =
    total > 0 ? Math.round((completed / total) * 100) : 0;

  const performanceScore =
    total > 0
      ? Math.round(
          ((completed + inProgress * 0.5) / total) * 100
        )
      : 0;

  const priorityCounts = {
    High: decisions.filter((decision) => decision.priority === "High").length,
    Medium: decisions.filter((decision) => decision.priority === "Medium")
      .length,
    Low: decisions.filter((decision) => decision.priority === "Low").length,
  };

  const categoryCounts = categories
    .map((category) => ({
      category,
      count: decisions.filter(
        (decision) =>
          (decision.category?.trim() || "Uncategorized") === category
      ).length,
    }))
    .sort((a, b) => b.count - a.count);

  const handleExport = () => {
    const rows = [
      [
        "Decision",
        "Category",
        "Priority",
        "Status",
        "Created At",
        "Updated At",
        "Notes",
      ],
      ...filteredDecisions.map((decision) => [
        decision.title,
        decision.category || "Uncategorized",
        decision.priority,
        decision.status,
        decision.createdAt,
        decision.updatedAt,
        decision.notes || "",
      ]),
    ];

    downloadCsv(rows, "decision-insights.csv");
  };

  const handleExportInsights = () => {
    const rows = [
      ["Insight", "Description", "Priority", "Category"],
      ...insights.map((insight) => [
        insight.title,
        insight.description,
        insight.priority,
        insight.category,
      ]),
    ];

    downloadCsv(rows, "decision-insights-recommendations.csv");
  };

  const refreshData = () => {
    setRefreshVersion((current) => current + 1);
  };

  return (
    <div
      style={{
        padding: "24px",
        color: "#111827",
        background: "#f9fafb",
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
            Decision Insights Dashboard
          </h2>
          <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
            Review decision patterns, priorities, and recommended follow-ups.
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
            onClick={handleExportInsights}
          >
            Export Insights
          </button>
        </div>
      </div>

      <div
        style={{
          ...cardStyle,
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <strong>Latest saved snapshot</strong>
          <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
            {latestSnapshot
              ? `${latestSnapshot.title} — ${formatDate(
                  latestSnapshot.createdAt
                )}`
              : "No saved snapshot available"}
          </p>
        </div>
        <div style={{ color: "#6b7280", fontSize: "14px" }}>
          History snapshots: {snapshots.length}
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
          { label: "Total Decisions", value: total },
          { label: "Pending", value: pending },
          { label: "In Progress", value: inProgress },
          { label: "Completed", value: completed },
          { label: "Rejected", value: rejected },
          { label: "High Priority Pending", value: highPriorityPending },
        ].map((metric) => (
          <div key={metric.label} style={cardStyle}>
            <p style={{ margin: 0, color: "#6b7280", fontSize: "13px" }}>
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
              height: "9px",
              background: "#e5e7eb",
              borderRadius: "20px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${completionRate}%`,
                height: "100%",
                background: "#059669",
              }}
            />
          </div>
          <p style={{ color: "#6b7280", fontSize: "13px" }}>
            Completed decisions divided by all recorded decisions.
          </p>
        </div>

        <div style={cardStyle}>
          <strong>Decision Performance Score</strong>
          <h2 style={{ fontSize: "30px", margin: "12px 0" }}>
            {performanceScore}%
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
                width: `${performanceScore}%`,
                height: "100%",
                background: "#2563eb",
              }}
            />
          </div>
          <p style={{ color: "#6b7280", fontSize: "13px" }}>
            Completed decisions count fully; in-progress decisions count half.
          </p>
        </div>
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
                    width: `${percentage}%`,
                    height: "100%",
                    background: getPriorityColor(priority),
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Insights & Recommendations</h3>
        <p style={{ color: "#6b7280", marginTop: "-4px" }}>
          These recommendations are generated from recorded decision statuses,
          priorities, dates, and categories.
        </p>

        <div style={{ display: "grid", gap: "12px" }}>
          {insights.map((insight) => (
            <div
              key={insight.id}
              style={{
                border: "1px solid #e5e7eb",
                borderLeft: `5px solid ${getPriorityColor(
                  insight.priority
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
                <strong>{insight.title}</strong>
                <span
                  style={{
                    color: getPriorityColor(insight.priority),
                    fontWeight: 700,
                    fontSize: "13px",
                  }}
                >
                  {insight.priority} Priority
                </span>
              </div>
              <p style={{ margin: "8px 0", color: "#4b5563" }}>
                {insight.description}
              </p>
              <span style={{ color: "#6b7280", fontSize: "12px" }}>
                Category: {insight.category}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Decision Categories</h3>

        {categoryCounts.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No category data available.</p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {categoryCounts.map((item) => (
              <div
                key={item.category}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "10px",
                  background: "#f9fafb",
                  borderRadius: "8px",
                }}
              >
                <span>{item.category}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        )}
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
          <h3 style={{ margin: 0 }}>Decision Explorer</h3>
          <button
            type="button"
            style={{
              ...buttonStyle,
              background: "#059669",
              color: "#ffffff",
            }}
            onClick={handleExport}
          >
            Export Filtered Decisions
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "10px",
            margin: "16px 0",
          }}
        >
          <input
            style={inputStyle}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search decisions..."
          />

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

          <select
            style={inputStyle}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Rejected">Rejected</option>
          </select>

          <select
            style={inputStyle}
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="All">All Categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <p style={{ color: "#6b7280", fontSize: "13px" }}>
          Showing {filteredDecisions.length} of {decisions.length} decisions.
        </p>

        {filteredDecisions.length === 0 ? (
          <p style={{ color: "#6b7280" }}>
            No decisions match the selected filters.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {filteredDecisions.map((decision) => (
              <div
                key={decision.id}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: "9px",
                  padding: "14px",
                  background: "#ffffff",
                }}
              >
                <strong>{decision.title}</strong>

                {decision.description && (
                  <p style={{ color: "#6b7280", margin: "6px 0" }}>
                    {decision.description}
                  </p>
                )}

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "8px",
                    marginTop: "10px",
                    fontSize: "12px",
                  }}
                >
                  <span
                    style={{
                      color: getPriorityColor(decision.priority),
                      fontWeight: 700,
                    }}
                  >
                    {decision.priority} Priority
                  </span>
                  <span>• {decision.status}</span>
                  <span>
                    • {decision.category || "Uncategorized"}
                  </span>
                  <span>• Created {formatDate(decision.createdAt)}</span>
                </div>

                {decision.notes && (
                  <p style={{ marginBottom: 0, color: "#6b7280" }}>
                    Notes: {decision.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <p style={{ margin: 0, color: "#6b7280", fontSize: "12px" }}>
        Data source: {HISTORY_KEY}. This dashboard is read-only and stores no
        additional decision records.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionInsights;
