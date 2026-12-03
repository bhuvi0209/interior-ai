
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { FurnitureItem } from "../types/Project";

type Priority = "High" | "Medium" | "Low";

type DecisionStatus =
  | "Pending"
  | "In Progress"
  | "Completed"
  | "Rejected";

interface Decision {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: DecisionStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = "interior-ai-room-optimization-decisions";

interface Props {
  furniture: FurnitureItem[];
}

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 18,
  boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
};

const buttonStyle: CSSProperties = {
  border: "none",
  borderRadius: 8,
  padding: "9px 14px",
  background: "#2563eb",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  background: "#ffffff",
  color: "#111827",
};

const mutedText: CSSProperties = {
  color: "#6b7280",
  fontSize: 13,
};

function readDecisions(): Decision[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      return [];
    }

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (item): item is Decision =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.status === "string"
    );
  } catch (error) {
    console.error("Unable to read optimization decisions:", error);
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

function getPercentage(value: number, total: number): number {
  if (total === 0) {
    return 0;
  }

  return Math.round((value / total) * 100);
}

function escapeCsv(value: unknown): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(decisions: Decision[]) {
  const headers = [
    "Title",
    "Description",
    "Category",
    "Priority",
    "Status",
    "Notes",
    "Created At",
    "Updated At",
  ];

  const rows = decisions.map((decision) => [
    decision.title,
    decision.description,
    decision.category,
    decision.priority,
    decision.status,
    decision.notes,
    decision.createdAt,
    decision.updatedAt,
  ]);

  const csv = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "furniture-optimization-decision-analytics.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function getPriorityColor(priority: string): string {
  switch (priority) {
    case "High":
      return "#dc2626";
    case "Medium":
      return "#d97706";
    case "Low":
      return "#059669";
    default:
      return "#6b7280";
  }
}

function getStatusColor(status: string): string {
  switch (status) {
    case "Completed":
      return "#059669";
    case "In Progress":
      return "#2563eb";
    case "Rejected":
      return "#dc2626";
    case "Pending":
      return "#d97706";
    default:
      return "#6b7280";
  }
}

function FurnitureRoomAssignmentOptimizationDecisionAnalytics({
  furniture,
}: Props) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [refreshVersion, setRefreshVersion] = useState(0);

  const decisions = useMemo(() => {
    return readDecisions();
  }, [refreshVersion, furniture.length]);

  const filteredDecisions = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return decisions.filter((decision) => {
      const matchesSearch =
        !searchValue ||
        decision.title.toLowerCase().includes(searchValue) ||
        (decision.description || "").toLowerCase().includes(searchValue) ||
        (decision.category || "").toLowerCase().includes(searchValue) ||
        (decision.notes || "").toLowerCase().includes(searchValue);

      const matchesStatus =
        statusFilter === "All" || decision.status === statusFilter;

      const matchesPriority =
        priorityFilter === "All" ||
        decision.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [decisions, search, statusFilter, priorityFilter]);

  const analytics = useMemo(() => {
    const total = decisions.length;

    const pending = decisions.filter(
      (item) => item.status === "Pending"
    ).length;

    const inProgress = decisions.filter(
      (item) => item.status === "In Progress"
    ).length;

    const completed = decisions.filter(
      (item) => item.status === "Completed"
    ).length;

    const rejected = decisions.filter(
      (item) => item.status === "Rejected"
    ).length;

    const high = decisions.filter(
      (item) => item.priority === "High"
    ).length;

    const medium = decisions.filter(
      (item) => item.priority === "Medium"
    ).length;

    const low = decisions.filter(
      (item) => item.priority === "Low"
    ).length;

    const categoryCounts: Record<string, number> = {};

    decisions.forEach((item) => {
      const category = item.category || "Uncategorized";
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    });

    const categories = Object.entries(categoryCounts).sort(
      (a, b) => b[1] - a[1]
    );

    const recent = [...decisions].sort((a, b) => {
      const dateA = new Date(
        a.updatedAt || a.createdAt || 0
      ).getTime();

      const dateB = new Date(
        b.updatedAt || b.createdAt || 0
      ).getTime();

      return dateB - dateA;
    }).slice(0, 5);

    return {
      total,
      pending,
      inProgress,
      completed,
      rejected,
      high,
      medium,
      low,
      completionRate: getPercentage(completed, total),
      categories,
      recent,
    };
  }, [decisions]);

  const metricCards = [
    {
      label: "Total Decisions",
      value: analytics.total,
      color: "#2563eb",
    },
    {
      label: "Pending",
      value: analytics.pending,
      color: "#d97706",
    },
    {
      label: "In Progress",
      value: analytics.inProgress,
      color: "#2563eb",
    },
    {
      label: "Completed",
      value: analytics.completed,
      color: "#059669",
    },
    {
      label: "Rejected",
      value: analytics.rejected,
      color: "#dc2626",
    },
    {
      label: "Completion Rate",
      value: `${analytics.completionRate}%`,
      color: "#7c3aed",
    },
  ];

  const barStyle = (value: number, total: number, color: string) => {
    const width = total === 0 ? 0 : (value / total) * 100;

    return {
      width: `${width}%`,
      height: 10,
      background: color,
      borderRadius: 10,
      minWidth: value > 0 ? 4 : 0,
    } as CSSProperties;
  };

  return (
    <div
      style={{
        padding: 24,
        display: "flex",
        flexDirection: "column",
        gap: 22,
        color: "#111827",
        background: "#f9fafb",
        borderRadius: 14,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 24 }}>
            Decision Analytics Dashboard
          </h2>

          <p style={{ ...mutedText, marginTop: 7 }}>
            Analyse furniture room optimization decisions and their progress.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={buttonStyle}
            onClick={() => setRefreshVersion((value) => value + 1)}
          >
            Refresh Data
          </button>

          <button
            type="button"
            style={{
              ...buttonStyle,
              background: "#059669",
            }}
            onClick={() => downloadCsv(filteredDecisions)}
            disabled={filteredDecisions.length === 0}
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
          gap: 12,
        }}
      >
        <div>
          <strong>Project Furniture</strong>
          <p style={{ ...mutedText, margin: "6px 0 0" }}>
            Furniture items currently in your project
          </p>
        </div>

        <strong style={{ fontSize: 24 }}>
          {furniture.length}
        </strong>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 12,
        }}
      >
        {metricCards.map((card) => (
          <div key={card.label} style={cardStyle}>
            <p style={{ ...mutedText, margin: 0 }}>
              {card.label}
            </p>

            <h2
              style={{
                color: card.color,
                fontSize: 28,
                margin: "10px 0 0",
              }}
            >
              {card.value}
            </h2>
          </div>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 16,
        }}
      >
        <section style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Decision Status Breakdown</h3>

          {[
            {
              label: "Pending",
              value: analytics.pending,
              color: "#d97706",
            },
            {
              label: "In Progress",
              value: analytics.inProgress,
              color: "#2563eb",
            },
            {
              label: "Completed",
              value: analytics.completed,
              color: "#059669",
            },
            {
              label: "Rejected",
              value: analytics.rejected,
              color: "#dc2626",
            },
          ].map((item) => (
            <div key={item.label} style={{ marginBottom: 16 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 7,
                  fontSize: 14,
                }}
              >
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>

              <div
                style={{
                  background: "#e5e7eb",
                  height: 10,
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                <div
                  style={barStyle(
                    item.value,
                    analytics.total,
                    item.color
                  )}
                />
              </div>
            </div>
          ))}
        </section>

        <section style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Priority Breakdown</h3>

          {[
            {
              label: "High Priority",
              value: analytics.high,
              color: "#dc2626",
            },
            {
              label: "Medium Priority",
              value: analytics.medium,
              color: "#d97706",
            },
            {
              label: "Low Priority",
              value: analytics.low,
              color: "#059669",
            },
          ].map((item) => (
            <div key={item.label} style={{ marginBottom: 18 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 7,
                  fontSize: 14,
                }}
              >
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>

              <div
                style={{
                  background: "#e5e7eb",
                  height: 10,
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                <div
                  style={barStyle(
                    item.value,
                    analytics.total,
                    item.color
                  )}
                />
              </div>
            </div>
          ))}
        </section>
      </div>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Decision Categories</h3>

        {analytics.categories.length === 0 ? (
          <p style={mutedText}>No decision categories available yet.</p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {analytics.categories.map(([category, count]) => (
              <div
                key={category}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  borderBottom: "1px solid #f3f4f6",
                  paddingBottom: 10,
                }}
              >
                <span>{category}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Recent Decision Activity</h3>

        {analytics.recent.length === 0 ? (
          <p style={mutedText}>
            No decisions have been created yet. Add decisions in the Day 112
            Decision Center to see analytics here.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {analytics.recent.map((decision) => (
              <div
                key={decision.id}
                style={{
                  borderBottom: "1px solid #e5e7eb",
                  paddingBottom: 12,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div style={{ flex: 1, minWidth: 180 }}>
                  <strong>{decision.title}</strong>

                  <p style={{ ...mutedText, margin: "5px 0" }}>
                    {decision.category || "Uncategorized"} ·{" "}
                    {formatDate(
                      decision.updatedAt || decision.createdAt
                    )}
                  </p>
                </div>

                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  <span
                    style={{
                      color: getPriorityColor(decision.priority),
                      background: "#f3f4f6",
                      borderRadius: 20,
                      padding: "5px 9px",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {decision.priority}
                  </span>

                  <span
                    style={{
                      color: getStatusColor(decision.status),
                      background: "#f3f4f6",
                      borderRadius: 20,
                      padding: "5px 9px",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {decision.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Search and Filter Decisions</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
          }}
        >
          <input
            style={inputStyle}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search title, category, notes..."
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
            <option value="Rejected">Rejected</option>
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

        <p style={mutedText}>
          Showing {filteredDecisions.length} of {decisions.length} decisions.
        </p>

        {filteredDecisions.length === 0 ? (
          <p style={mutedText}>No matching decisions found.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 620,
                textAlign: "left",
              }}
            >
              <thead>
                <tr style={{ background: "#f3f4f6" }}>
                  {["Decision", "Category", "Priority", "Status", "Updated"].map(
                    (heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: 11,
                          fontSize: 13,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {heading}
                      </th>
                    )
                  )}
                </tr>
              </thead>

              <tbody>
                {filteredDecisions.map((decision) => (
                  <tr key={decision.id}>
                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      <strong>{decision.title}</strong>
                      {decision.description && (
                        <p style={{ ...mutedText, margin: "4px 0 0" }}>
                          {decision.description}
                        </p>
                      )}
                    </td>

                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      {decision.category || "Uncategorized"}
                    </td>

                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                        color: getPriorityColor(decision.priority),
                        fontWeight: 600,
                      }}
                    >
                      {decision.priority}
                    </td>

                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                        color: getStatusColor(decision.status),
                        fontWeight: 600,
                      }}
                    >
                      {decision.status}
                    </td>

                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatDate(
                        decision.updatedAt || decision.createdAt
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p style={{ ...mutedText, margin: 0 }}>
        Analytics are calculated from the saved Day 112 decisions in this
        browser. Click Refresh Data after changing decisions in another
        component.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionAnalytics;
