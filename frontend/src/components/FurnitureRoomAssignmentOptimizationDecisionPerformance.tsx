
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
  description?: string;
  category?: string;
  priority: Priority;
  status: DecisionStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface Props {
  furniture: FurnitureItem[];
}

const STORAGE_KEY = "interior-ai-room-optimization-decisions";

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 18,
  boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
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

const primaryButton: CSSProperties = {
  background: "#2563eb",
  color: "#ffffff",
  border: "none",
  borderRadius: 8,
  padding: "9px 14px",
  fontWeight: 600,
  cursor: "pointer",
};

function readDecisions(): Decision[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is Decision =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.status === "string"
    );
  } catch (error) {
    console.error("Unable to read decision data:", error);
    return [];
  }
}

function percentage(value: number, total: number): number {
  return total === 0 ? 0 : Math.round((value / total) * 100);
}

function formatDate(value?: string): string {
  if (!value) return "Unknown date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleDateString();
}

function daysSince(value?: string): number | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const difference = Date.now() - date.getTime();

  return Math.max(0, Math.floor(difference / 86400000));
}

function escapeCsv(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function exportCsv(decisions: Decision[]) {
  const headers = [
    "Decision",
    "Category",
    "Priority",
    "Status",
    "Created At",
    "Updated At",
    "Days Open",
    "Description",
    "Notes",
  ];

  const rows = decisions.map((decision) => [
    decision.title,
    decision.category || "Uncategorized",
    decision.priority,
    decision.status,
    decision.createdAt,
    decision.updatedAt,
    daysSince(decision.createdAt) ?? "",
    decision.description || "",
    decision.notes || "",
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
  link.download = "furniture-decision-performance.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function statusColor(status: string): string {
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

function priorityColor(priority: string): string {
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

function ProgressBar({
  value,
  color,
}: {
  value: number;
  color: string;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: 10,
        background: "#e5e7eb",
        borderRadius: 20,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: `${Math.min(100, Math.max(0, value))}%`,
          height: "100%",
          background: color,
          borderRadius: 20,
          transition: "width 0.2s ease",
        }}
      />
    </div>
  );
}

function FurnitureRoomAssignmentOptimizationDecisionPerformance({
  furniture,
}: Props) {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [ageFilter, setAgeFilter] = useState("All");

  const decisions = useMemo(
    () => readDecisions(),
    [refreshVersion, furniture.length]
  );

  const metrics = useMemo(() => {
    const total = decisions.length;

    const completed = decisions.filter(
      (item) => item.status === "Completed"
    ).length;

    const pending = decisions.filter(
      (item) => item.status === "Pending"
    ).length;

    const inProgress = decisions.filter(
      (item) => item.status === "In Progress"
    ).length;

    const rejected = decisions.filter(
      (item) => item.status === "Rejected"
    ).length;

    const high = decisions.filter(
      (item) => item.priority === "High"
    );

    const highCompleted = high.filter(
      (item) => item.status === "Completed"
    ).length;

    const overdue = decisions.filter((item) => {
      const age = daysSince(item.createdAt);

      return item.status === "Pending" && age !== null && age >= 7;
    });

    const performanceScore =
      total === 0
        ? 0
        : Math.round(
            ((completed + inProgress * 0.5) / total) * 100
          );

    const categoryMap: Record<
      string,
      { total: number; completed: number; pending: number }
    > = {};

    decisions.forEach((item) => {
      const category = item.category?.trim() || "Uncategorized";

      if (!categoryMap[category]) {
        categoryMap[category] = {
          total: 0,
          completed: 0,
          pending: 0,
        };
      }

      categoryMap[category].total += 1;

      if (item.status === "Completed") {
        categoryMap[category].completed += 1;
      }

      if (item.status === "Pending") {
        categoryMap[category].pending += 1;
      }
    });

    const categories = Object.entries(categoryMap)
      .map(([name, values]) => ({
        name,
        ...values,
        completionRate: percentage(
          values.completed,
          values.total
        ),
      }))
      .sort((a, b) => b.total - a.total);

    const recent = [...decisions]
      .sort((a, b) => {
        const dateA = new Date(
          a.updatedAt || a.createdAt || 0
        ).getTime();

        const dateB = new Date(
          b.updatedAt || b.createdAt || 0
        ).getTime();

        return dateB - dateA;
      })
      .slice(0, 5);

    return {
      total,
      completed,
      pending,
      inProgress,
      rejected,
      highTotal: high.length,
      highCompleted,
      overdue,
      performanceScore,
      completionRate: percentage(completed, total),
      pendingRate: percentage(pending, total),
      rejectionRate: percentage(rejected, total),
      highPriorityCompletionRate: percentage(
        highCompleted,
        high.length
      ),
      categories,
      recent,
    };
  }, [decisions]);

  const filteredDecisions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return decisions.filter((decision) => {
      const matchesSearch =
        !query ||
        decision.title.toLowerCase().includes(query) ||
        (decision.category || "").toLowerCase().includes(query) ||
        (decision.description || "").toLowerCase().includes(query) ||
        (decision.notes || "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" ||
        decision.status === statusFilter;

      const matchesPriority =
        priorityFilter === "All" ||
        decision.priority === priorityFilter;

      const age = daysSince(decision.createdAt);

      const matchesAge =
        ageFilter === "All" ||
        (ageFilter === "Under 7 days" &&
          age !== null &&
          age < 7) ||
        (ageFilter === "7 days or older" &&
          age !== null &&
          age >= 7);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesAge
      );
    });
  }, [
    decisions,
    search,
    statusFilter,
    priorityFilter,
    ageFilter,
  ]);

  const summaryCards = [
    {
      label: "Total Decisions",
      value: metrics.total,
      color: "#2563eb",
    },
    {
      label: "Performance Score",
      value: `${metrics.performanceScore}%`,
      color: "#7c3aed",
    },
    {
      label: "Completion Rate",
      value: `${metrics.completionRate}%`,
      color: "#059669",
    },
    {
      label: "Pending Decisions",
      value: metrics.pending,
      color: "#d97706",
    },
    {
      label: "Overdue Pending",
      value: metrics.overdue.length,
      color: "#dc2626",
    },
    {
      label: "Rejected Decisions",
      value: metrics.rejected,
      color: "#dc2626",
    },
  ];

  return (
    <div
      style={{
        padding: 24,
        background: "#f9fafb",
        borderRadius: 14,
        display: "flex",
        flexDirection: "column",
        gap: 22,
        color: "#111827",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 24 }}>
            Decision Performance Dashboard
          </h2>

          <p style={{ ...mutedText, marginTop: 7 }}>
            Measure decision progress, completion, priority handling,
            and outstanding work.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={primaryButton}
            onClick={() =>
              setRefreshVersion((version) => version + 1)
            }
          >
            Refresh Data
          </button>

          <button
            type="button"
            style={{
              ...primaryButton,
              background: "#059669",
            }}
            onClick={() => exportCsv(filteredDecisions)}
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
          gap: 10,
        }}
      >
        <div>
          <strong>Furniture in Current Project</strong>
          <p style={{ ...mutedText, margin: "5px 0 0" }}>
            Current furniture item count
          </p>
        </div>

        <strong style={{ fontSize: 25 }}>
          {furniture.length}
        </strong>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
          gap: 12,
        }}
      >
        {summaryCards.map((card) => (
          <div key={card.label} style={cardStyle}>
            <p style={{ ...mutedText, margin: 0 }}>
              {card.label}
            </p>

            <h2
              style={{
                color: card.color,
                fontSize: 27,
                margin: "10px 0 0",
              }}
            >
              {card.value}
            </h2>
          </div>
        ))}
      </div>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Overall Performance</h3>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 8,
          }}
        >
          <strong>Decision performance score</strong>
          <strong>{metrics.performanceScore}%</strong>
        </div>

        <ProgressBar
          value={metrics.performanceScore}
          color="#7c3aed"
        />

        <p style={mutedText}>
          Score formula: Completed decisions count as 1 point,
          In Progress decisions count as 0.5 points, and Pending or
          Rejected decisions count as 0 points. This is a simple
          workflow indicator, not an AI-generated quality score.
        </p>
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
          gap: 16,
        }}
      >
        <section style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Status Performance</h3>

          {[
            {
              label: "Completed",
              value: metrics.completed,
              rate: metrics.completionRate,
              color: "#059669",
            },
            {
              label: "Pending",
              value: metrics.pending,
              rate: metrics.pendingRate,
              color: "#d97706",
            },
            {
              label: "In Progress",
              value: metrics.inProgress,
              rate: percentage(
                metrics.inProgress,
                metrics.total
              ),
              color: "#2563eb",
            },
            {
              label: "Rejected",
              value: metrics.rejected,
              rate: metrics.rejectionRate,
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
                <strong>
                  {item.value} ({item.rate}%)
                </strong>
              </div>

              <ProgressBar
                value={item.rate}
                color={item.color}
              />
            </div>
          ))}
        </section>

        <section style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>High Priority Performance</h3>

          <h2 style={{ fontSize: 30, margin: "12px 0" }}>
            {metrics.highPriorityCompletionRate}%
          </h2>

          <ProgressBar
            value={metrics.highPriorityCompletionRate}
            color="#dc2626"
          />

          <p style={mutedText}>
            {metrics.highCompleted} of {metrics.highTotal} high-priority
            decisions completed.
          </p>

          <div
            style={{
              borderTop: "1px solid #e5e7eb",
              paddingTop: 12,
              marginTop: 12,
            }}
          >
            <strong>Overdue pending decisions</strong>
            <p style={{ ...mutedText, marginBottom: 0 }}>
              {metrics.overdue.length} pending decisions have been open
              for at least 7 days.
            </p>
          </div>
        </section>
      </div>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Category-wise Performance</h3>

        {metrics.categories.length === 0 ? (
          <p style={mutedText}>
            No decision category data is available yet.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 17 }}>
            {metrics.categories.map((category) => (
              <div key={category.name}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 8,
                    marginBottom: 7,
                  }}
                >
                  <strong>{category.name}</strong>
                  <span style={mutedText}>
                    {category.completed}/{category.total} completed ·{" "}
                    {category.completionRate}%
                  </span>
                </div>

                <ProgressBar
                  value={category.completionRate}
                  color="#059669"
                />

                <p style={{ ...mutedText, margin: "5px 0 0" }}>
                  {category.pending} pending
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Decisions Requiring Attention</h3>

        {metrics.overdue.length === 0 ? (
          <p style={mutedText}>
            No pending decisions have reached the 7-day threshold.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {metrics.overdue.map((decision) => (
              <div
                key={decision.id}
                style={{
                  padding: 12,
                  border: "1px solid #fecaca",
                  borderRadius: 8,
                  background: "#fff7f7",
                }}
              >
                <strong>{decision.title}</strong>

                <p style={{ ...mutedText, margin: "5px 0" }}>
                  {decision.category || "Uncategorized"} ·{" "}
                  {decision.priority} priority
                </p>

                <span style={{ color: "#dc2626", fontSize: 13 }}>
                  Open for {daysSince(decision.createdAt)} days
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Recent Decision Updates</h3>

        {metrics.recent.length === 0 ? (
          <p style={mutedText}>
            No decisions found. Create decisions in the Day 112 Decision
            Center to see performance information here.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {metrics.recent.map((decision) => (
              <div
                key={decision.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  gap: 10,
                  paddingBottom: 12,
                  borderBottom: "1px solid #e5e7eb",
                }}
              >
                <div style={{ flex: 1, minWidth: 180 }}>
                  <strong>{decision.title}</strong>

                  <p style={{ ...mutedText, margin: "5px 0 0" }}>
                    Updated:{" "}
                    {formatDate(
                      decision.updatedAt || decision.createdAt
                    )}
                  </p>
                </div>

                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  <span
                    style={{
                      color: priorityColor(decision.priority),
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {decision.priority}
                  </span>

                  <span
                    style={{
                      color: statusColor(decision.status),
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
        <h3 style={{ marginTop: 0 }}>Search and Filter Performance Records</h3>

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
            placeholder="Search decisions..."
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

          <select
            style={inputStyle}
            value={ageFilter}
            onChange={(event) => setAgeFilter(event.target.value)}
          >
            <option value="All">All Ages</option>
            <option value="Under 7 days">Under 7 days</option>
            <option value="7 days or older">7 days or older</option>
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
                minWidth: 650,
                borderCollapse: "collapse",
                textAlign: "left",
              }}
            >
              <thead>
                <tr style={{ background: "#f3f4f6" }}>
                  {[
                    "Decision",
                    "Category",
                    "Priority",
                    "Status",
                    "Age",
                  ].map((heading) => (
                    <th
                      key={heading}
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                        fontSize: 13,
                      }}
                    >
                      {heading}
                    </th>
                  ))}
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
                        color: priorityColor(decision.priority),
                        fontWeight: 600,
                      }}
                    >
                      {decision.priority}
                    </td>

                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                        color: statusColor(decision.status),
                        fontWeight: 600,
                      }}
                    >
                      {decision.status}
                    </td>

                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      {daysSince(decision.createdAt) ?? "Unknown"} days
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p style={{ ...mutedText, margin: 0 }}>
        Performance calculations are rule-based and use the decision records
        saved in this browser. A pending decision is considered overdue after
        7 days from its creation date. Click Refresh Data after updating
        decisions in the Day 112 component.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionPerformance;
