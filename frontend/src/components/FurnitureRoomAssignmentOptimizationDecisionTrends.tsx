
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

interface Props {
  furniture: FurnitureItem[];
}

const HISTORY_KEY =
  "interior-ai-room-optimization-decision-history";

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

const buttonStyle: CSSProperties = {
  border: "none",
  borderRadius: 8,
  padding: "9px 14px",
  background: "#2563eb",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

function readSnapshots(): DecisionSnapshot[] {
  try {
    const saved = localStorage.getItem(HISTORY_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is DecisionSnapshot =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.createdAt === "string" &&
        Array.isArray(item.decisions)
    );
  } catch (error) {
    console.error("Unable to read decision snapshots:", error);
    return [];
  }
}

function getPerformance(snapshot: DecisionSnapshot): number {
  if (typeof snapshot.performanceScore === "number") {
    return Math.max(0, Math.min(100, snapshot.performanceScore));
  }

  const total = snapshot.decisions.length;

  if (total === 0) return 0;

  const completed = snapshot.decisions.filter(
    (item) => item.status === "Completed"
  ).length;

  const inProgress = snapshot.decisions.filter(
    (item) => item.status === "In Progress"
  ).length;

  return Math.round(((completed + inProgress * 0.5) / total) * 100);
}

function getSnapshotCount(
  snapshot: DecisionSnapshot,
  field: "pending" | "inProgress" | "completed" | "rejected" | "high" | "medium" | "low"
): number {
  const storedValue = snapshot[field];

  if (typeof storedValue === "number") {
    return storedValue;
  }

  if (field === "pending" || field === "inProgress" ||
      field === "completed" || field === "rejected") {
    return snapshot.decisions.filter(
      (item) => item.status ===
        (field === "inProgress"
          ? "In Progress"
          : field.charAt(0).toUpperCase() + field.slice(1))
    ).length;
  }

  return snapshot.decisions.filter(
    (item) => item.priority === field.charAt(0).toUpperCase() + field.slice(1)
  ).length;
}

function getTotal(snapshot: DecisionSnapshot): number {
  return typeof snapshot.total === "number"
    ? snapshot.total
    : snapshot.decisions.length;
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleDateString();
}

function escapeCsv(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function exportCsv(snapshots: DecisionSnapshot[]) {
  const headers = [
    "Snapshot",
    "Date",
    "Total Decisions",
    "Performance Score",
    "Pending",
    "In Progress",
    "Completed",
    "Rejected",
    "High Priority",
    "Medium Priority",
    "Low Priority",
  ];

  const rows = snapshots.map((snapshot) => [
    snapshot.title,
    snapshot.createdAt,
    getTotal(snapshot),
    `${getPerformance(snapshot)}%`,
    getSnapshotCount(snapshot, "pending"),
    getSnapshotCount(snapshot, "inProgress"),
    getSnapshotCount(snapshot, "completed"),
    getSnapshotCount(snapshot, "rejected"),
    getSnapshotCount(snapshot, "high"),
    getSnapshotCount(snapshot, "medium"),
    getSnapshotCount(snapshot, "low"),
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
  link.download = "furniture-decision-trends.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function TrendBar({
  label,
  value,
  max,
  color,
  suffix = "",
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  suffix?: string;
}) {
  const width = max > 0 ? (value / max) * 100 : 0;

  return (
    <div style={{ marginBottom: 15 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 6,
          fontSize: 14,
        }}
      >
        <span>{label}</span>
        <strong>{value}{suffix}</strong>
      </div>

      <div
        style={{
          height: 10,
          background: "#e5e7eb",
          borderRadius: 20,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${Math.max(0, Math.min(100, width))}%`,
            height: "100%",
            background: color,
            borderRadius: 20,
          }}
        />
      </div>
    </div>
  );
}

function FurnitureRoomAssignmentOptimizationDecisionTrends({
  furniture,
}: Props) {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("All");
  const [selectedMetric, setSelectedMetric] = useState("Performance Score");

  const snapshots = useMemo(() => {
    return readSnapshots().sort(
      (a, b) =>
        new Date(a.createdAt).getTime() -
        new Date(b.createdAt).getTime()
    );
  }, [refreshVersion, furniture.length]);

  const filteredSnapshots = useMemo(() => {
    const query = search.trim().toLowerCase();
    const now = Date.now();

    return snapshots.filter((snapshot) => {
      const matchesSearch =
        !query ||
        snapshot.title.toLowerCase().includes(query) ||
        formatDate(snapshot.createdAt).toLowerCase().includes(query);

      const date = new Date(snapshot.createdAt).getTime();
      const ageDays = (now - date) / 86400000;

      const matchesPeriod =
        period === "All" ||
        (period === "Last 30 days" && ageDays <= 30) ||
        (period === "Last 90 days" && ageDays <= 90) ||
        (period === "Last 365 days" && ageDays <= 365);

      return matchesSearch && matchesPeriod;
    });
  }, [snapshots, search, period]);

  const analytics = useMemo(() => {
    const count = filteredSnapshots.length;
    const latest = filteredSnapshots[count - 1];
    const previous = count >= 2 ? filteredSnapshots[count - 2] : undefined;

    const scores = filteredSnapshots.map(getPerformance);
    const bestScore = scores.length ? Math.max(...scores) : 0;
    const lowestScore = scores.length ? Math.min(...scores) : 0;

    const firstScore = scores.length ? scores[0] : 0;
    const latestScore = scores.length ? scores[scores.length - 1] : 0;

    const scoreChange = latestScore - firstScore;

    const totalDecisions = filteredSnapshots.map(getTotal);
    const completedCounts = filteredSnapshots.map((item) =>
      getSnapshotCount(item, "completed")
    );
    const pendingCounts = filteredSnapshots.map((item) =>
      getSnapshotCount(item, "pending")
    );
    const rejectedCounts = filteredSnapshots.map((item) =>
      getSnapshotCount(item, "rejected")
    );

    const latestCategories: Record<string, number> = {};
    const previousCategories: Record<string, number> = {};

    latest?.decisions.forEach((decision) => {
      const category = decision.category?.trim() || "Uncategorized";
      latestCategories[category] = (latestCategories[category] || 0) + 1;
    });

    previous?.decisions.forEach((decision) => {
      const category = decision.category?.trim() || "Uncategorized";
      previousCategories[category] =
        (previousCategories[category] || 0) + 1;
    });

    const categoryNames = Array.from(
      new Set([
        ...Object.keys(latestCategories),
        ...Object.keys(previousCategories),
      ])
    );

    const categoryComparison = categoryNames
      .map((name) => ({
        name,
        latest: latestCategories[name] || 0,
        previous: previousCategories[name] || 0,
        change:
          (latestCategories[name] || 0) -
          (previousCategories[name] || 0),
      }))
      .sort((a, b) => b.latest - a.latest);

    return {
      count,
      latest,
      previous,
      bestScore,
      lowestScore,
      firstScore,
      latestScore,
      scoreChange,
      totalDecisions,
      completedCounts,
      pendingCounts,
      rejectedCounts,
      categoryComparison,
    };
  }, [filteredSnapshots]);

  const metricValues = useMemo(() => {
    switch (selectedMetric) {
      case "Total Decisions":
        return filteredSnapshots.map(getTotal);
      case "Completed Decisions":
        return filteredSnapshots.map((item) =>
          getSnapshotCount(item, "completed")
        );
      case "Pending Decisions":
        return filteredSnapshots.map((item) =>
          getSnapshotCount(item, "pending")
        );
      case "Rejected Decisions":
        return filteredSnapshots.map((item) =>
          getSnapshotCount(item, "rejected")
        );
      default:
        return filteredSnapshots.map(getPerformance);
    }
  }, [filteredSnapshots, selectedMetric]);

  const metricMax = Math.max(100, ...metricValues, 1);

  const latest = analytics.latest;
  const previous = analytics.previous;

  const latestScore = latest ? getPerformance(latest) : 0;
  const previousScore = previous ? getPerformance(previous) : 0;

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
            Decision Trends Dashboard
          </h2>

          <p style={{ ...mutedText, marginTop: 7 }}>
            Explore how your saved furniture optimization decisions change
            across historical snapshots.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={buttonStyle}
            onClick={() => setRefreshVersion((value) => value + 1)}
          >
            Refresh History
          </button>

          <button
            type="button"
            style={{ ...buttonStyle, background: "#059669" }}
            onClick={() => exportCsv(filteredSnapshots)}
            disabled={filteredSnapshots.length === 0}
          >
            Export CSV
          </button>
        </div>
      </div>

      <div style={cardStyle}>
        <strong>Current Project Furniture</strong>
        <p style={{ ...mutedText, margin: "5px 0 0" }}>
          Furniture items in the current project: {furniture.length}
        </p>
      </div>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Find Historical Trends</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 12,
          }}
        >
          <input
            style={inputStyle}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search snapshot title or date..."
          />

          <select
            style={inputStyle}
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="All">All dates</option>
            <option value="Last 30 days">Last 30 days</option>
            <option value="Last 90 days">Last 90 days</option>
            <option value="Last 365 days">Last 365 days</option>
          </select>
        </div>

        <p style={mutedText}>
          Showing {filteredSnapshots.length} of {snapshots.length} snapshots.
        </p>
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
          gap: 12,
        }}
      >
        {[
          {
            label: "Snapshots",
            value: analytics.count,
            color: "#2563eb",
          },
          {
            label: "Latest Performance",
            value: `${analytics.latestScore}%`,
            color: "#7c3aed",
          },
          {
            label: "Best Performance",
            value: `${analytics.bestScore}%`,
            color: "#059669",
          },
          {
            label: "Lowest Performance",
            value: `${analytics.lowestScore}%`,
            color: "#dc2626",
          },
          {
            label: "Change Across Period",
            value: `${analytics.scoreChange > 0 ? "+" : ""}${analytics.scoreChange} points`,
            color: analytics.scoreChange >= 0 ? "#059669" : "#dc2626",
          },
        ].map((item) => (
          <div key={item.label} style={cardStyle}>
            <p style={{ ...mutedText, margin: 0 }}>{item.label}</p>
            <h2
              style={{
                margin: "10px 0 0",
                fontSize: 25,
                color: item.color,
              }}
            >
              {item.value}
            </h2>
          </div>
        ))}
      </div>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Performance Trend</h3>

        {filteredSnapshots.length === 0 ? (
          <p style={mutedText}>
            No historical snapshots found. Save snapshots in the Day 115
            Decision History component first.
          </p>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 12,
              }}
            >
              <strong>Performance score by snapshot</strong>
              <span style={mutedText}>
                {analytics.firstScore}% to {analytics.latestScore}%
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: 10,
                height: 190,
                overflowX: "auto",
                padding: "12px 4px 0",
                borderBottom: "1px solid #d1d5db",
              }}
            >
              {filteredSnapshots.map((snapshot) => {
                const score = getPerformance(snapshot);
                const height = Math.max(4, (score / 100) * 150);

                return (
                  <div
                    key={snapshot.id}
                    title={`${snapshot.title}: ${score}%`}
                    style={{
                      minWidth: 55,
                      flex: "1 0 55px",
                      maxWidth: 100,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      height: "100%",
                      gap: 5,
                    }}
                  >
                    <strong style={{ fontSize: 12 }}>{score}%</strong>
                    <div
                      style={{
                        width: "65%",
                        height,
                        background: "#7c3aed",
                        borderRadius: "6px 6px 0 0",
                      }}
                    />
                    <span style={{ ...mutedText, fontSize: 10 }}>
                      {formatDate(snapshot.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Choose a Metric to Explore</h3>

        <select
          style={inputStyle}
          value={selectedMetric}
          onChange={(event) => setSelectedMetric(event.target.value)}
        >
          <option value="Performance Score">Performance Score</option>
          <option value="Total Decisions">Total Decisions</option>
          <option value="Completed Decisions">Completed Decisions</option>
          <option value="Pending Decisions">Pending Decisions</option>
          <option value="Rejected Decisions">Rejected Decisions</option>
        </select>

        {metricValues.length === 0 ? (
          <p style={mutedText}>No data available for this metric.</p>
        ) : (
          <div style={{ marginTop: 18 }}>
            {filteredSnapshots.map((snapshot, index) => (
              <TrendBar
                key={snapshot.id}
                label={`${snapshot.title} · ${formatDate(snapshot.createdAt)}`}
                value={metricValues[index]}
                max={metricMax}
                color="#2563eb"
                suffix={
                  selectedMetric === "Performance Score" ? "%" : ""
                }
              />
            ))}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Latest Snapshot Status Breakdown</h3>

        {!latest ? (
          <p style={mutedText}>No snapshot data is available.</p>
        ) : (
          <>
            {[
              {
                label: "Completed",
                value: getSnapshotCount(latest, "completed"),
                color: "#059669",
              },
              {
                label: "Pending",
                value: getSnapshotCount(latest, "pending"),
                color: "#d97706",
              },
              {
                label: "In Progress",
                value: getSnapshotCount(latest, "inProgress"),
                color: "#2563eb",
              },
              {
                label: "Rejected",
                value: getSnapshotCount(latest, "rejected"),
                color: "#dc2626",
              },
            ].map((item) => (
              <TrendBar
                key={item.label}
                label={item.label}
                value={item.value}
                max={Math.max(getTotal(latest), 1)}
                color={item.color}
              />
            ))}
          </>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Latest vs Previous Snapshot</h3>

        {!latest || !previous ? (
          <p style={mutedText}>
            Save at least two snapshots in Day 115 to see a comparison.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                minWidth: 520,
                borderCollapse: "collapse",
                textAlign: "left",
              }}
            >
              <thead>
                <tr style={{ background: "#f3f4f6" }}>
                  {["Metric", "Previous", "Latest", "Change"].map((item) => (
                    <th
                      key={item}
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      {item}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {[
                  {
                    label: "Total Decisions",
                    oldValue: getTotal(previous),
                    newValue: getTotal(latest),
                  },
                  {
                    label: "Completed",
                    oldValue: getSnapshotCount(previous, "completed"),
                    newValue: getSnapshotCount(latest, "completed"),
                  },
                  {
                    label: "Pending",
                    oldValue: getSnapshotCount(previous, "pending"),
                    newValue: getSnapshotCount(latest, "pending"),
                  },
                  {
                    label: "Rejected",
                    oldValue: getSnapshotCount(previous, "rejected"),
                    newValue: getSnapshotCount(latest, "rejected"),
                  },
                  {
                    label: "Performance Score",
                    oldValue: previousScore,
                    newValue: latestScore,
                  },
                ].map((item) => {
                  const difference = item.newValue - item.oldValue;

                  return (
                    <tr key={item.label}>
                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {item.label}
                      </td>
                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {item.oldValue}
                        {item.label === "Performance Score" ? "%" : ""}
                      </td>
                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {item.newValue}
                        {item.label === "Performance Score" ? "%" : ""}
                      </td>
                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #e5e7eb",
                          color:
                            difference > 0
                              ? "#059669"
                              : difference < 0
                                ? "#dc2626"
                                : "#6b7280",
                          fontWeight: 600,
                        }}
                      >
                        {difference > 0 ? "+" : ""}
                        {difference}
                        {item.label === "Performance Score" ? " points" : ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <p style={mutedText}>
              A higher pending or rejected count is not necessarily an
              improvement. Review each metric in its context.
            </p>
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Category Changes</h3>

        {!latest ? (
          <p style={mutedText}>No snapshot data is available.</p>
        ) : analytics.categoryComparison.length === 0 ? (
          <p style={mutedText}>
            No categorized decisions were found in the latest snapshots.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                minWidth: 450,
                borderCollapse: "collapse",
                textAlign: "left",
              }}
            >
              <thead>
                <tr style={{ background: "#f3f4f6" }}>
                  {["Category", "Previous", "Latest", "Change"].map(
                    (heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: 11,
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
                {analytics.categoryComparison.map((category) => (
                  <tr key={category.name}>
                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      {category.name}
                    </td>
                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      {category.previous}
                    </td>
                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                      }}
                    >
                      {category.latest}
                    </td>
                    <td
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                        color:
                          category.change > 0
                            ? "#059669"
                            : category.change < 0
                              ? "#dc2626"
                              : "#6b7280",
                        fontWeight: 600,
                      }}
                    >
                      {category.change > 0 ? "+" : ""}
                      {category.change}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={mutedText}>
              Category changes compare decision counts in the latest snapshot
              with the immediately previous snapshot.
            </p>
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Snapshot Timeline</h3>

        {filteredSnapshots.length === 0 ? (
          <p style={mutedText}>
            No snapshots match your current search or date filter.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {[...filteredSnapshots].reverse().map((snapshot) => (
              <div
                key={snapshot.id}
                style={{
                  borderLeft: "4px solid #7c3aed",
                  padding: "8px 12px",
                  background: "#f9fafb",
                  borderRadius: 6,
                }}
              >
                <strong>{snapshot.title}</strong>
                <p style={{ ...mutedText, margin: "5px 0" }}>
                  {formatDate(snapshot.createdAt)}
                </p>
                <span style={{ fontSize: 13 }}>
                  {getTotal(snapshot)} decisions ·{" "}
                  {getSnapshotCount(snapshot, "completed")} completed ·{" "}
                  {getPerformance(snapshot)}% performance
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <p style={{ ...mutedText, margin: 0 }}>
        Trends are calculated from manually saved Day 115 snapshots.
        Create new snapshots at different times to build a useful history.
        The dashboard does not automatically record changes to Day 112
        decisions.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionTrends;
