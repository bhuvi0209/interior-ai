
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { FurnitureItem } from "../types/Project";

interface RoomSummary {
  room: string;
  count: number;
}

interface OptimizationSnapshot {
  id: string;
  title: string;
  createdAt: string;
  score: number;
  totalFurniture: number;
  assignedFurniture: number;
  unassignedFurniture: number;
  totalActions: number;
  pendingActions: number;
  reviewedActions: number;
  completedActions: number;
  rooms?: RoomSummary[];
}

interface OptimizationGoals {
  scoreTarget: number;
  coverageTarget: number;
  plannerTarget: number;
  updatedAt?: string;
}

interface AchievementRecord {
  id: string;
  snapshotId: string;
  metric: string;
  currentValue: number;
  targetValue: number;
  achieved: boolean;
  recordedAt: string;
}

interface Props {
  furniture: FurnitureItem[];
}

const HISTORY_KEY = "interior-ai-room-optimization-history";
const GOALS_KEY = "interior-ai-room-optimization-goals";
const ACHIEVEMENTS_KEY =
  "interior-ai-room-optimization-achievement-history";

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: "12px",
  padding: "18px",
  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
};

const buttonStyle: CSSProperties = {
  padding: "9px 14px",
  border: "none",
  borderRadius: "7px",
  background: "#2563eb",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

const inputStyle: CSSProperties = {
  padding: "10px",
  border: "1px solid #d1d5db",
  borderRadius: "7px",
  width: "100%",
  boxSizing: "border-box",
};

function readArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function readGoals(): OptimizationGoals {
  const defaults: OptimizationGoals = {
    scoreTarget: 90,
    coverageTarget: 95,
    plannerTarget: 80,
  };

  try {
    const raw = localStorage.getItem(GOALS_KEY);
    if (!raw) return defaults;

    const parsed = JSON.parse(raw) as Partial<OptimizationGoals>;

    return {
      scoreTarget:
        typeof parsed.scoreTarget === "number"
          ? parsed.scoreTarget
          : defaults.scoreTarget,
      coverageTarget:
        typeof parsed.coverageTarget === "number"
          ? parsed.coverageTarget
          : defaults.coverageTarget,
      plannerTarget:
        typeof parsed.plannerTarget === "number"
          ? parsed.plannerTarget
          : defaults.plannerTarget,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return defaults;
  }
}

function getCoverage(snapshot: OptimizationSnapshot): number {
  if (snapshot.totalFurniture <= 0) return 0;

  return Math.round(
    (snapshot.assignedFurniture / snapshot.totalFurniture) * 100
  );
}

function getPlannerProgress(snapshot: OptimizationSnapshot): number {
  if (snapshot.totalActions <= 0) return 100;

  return Math.round(
    ((snapshot.completedActions +
      snapshot.reviewedActions * 0.5) /
      snapshot.totalActions) *
      100
  );
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleDateString();
}

function formatChange(value: number): string {
  if (value > 0) return `+${value.toFixed(1)}`;
  return value.toFixed(1);
}

function ProgressBar({
  value,
  color = "#2563eb",
}: {
  value: number;
  color?: string;
}) {
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <div
      style={{
        width: "100%",
        height: "10px",
        background: "#e5e7eb",
        borderRadius: "20px",
        overflow: "hidden",
        marginTop: "8px",
      }}
    >
      <div
        style={{
          width: `${safeValue}%`,
          height: "100%",
          background: color,
          borderRadius: "20px",
        }}
      />
    </div>
  );
}

function MetricCard({
  title,
  value,
  target,
  description,
}: {
  title: string;
  value: number;
  target: number;
  description: string;
}) {
  const achieved = value >= target;

  return (
    <div style={cardStyle}>
      <div style={{ color: "#64748b", fontSize: "13px" }}>{title}</div>

      <div
        style={{
          fontSize: "28px",
          fontWeight: 700,
          marginTop: "8px",
          color: "#111827",
        }}
      >
        {value.toFixed(1)}%
      </div>

      <ProgressBar
        value={value}
        color={achieved ? "#16a34a" : "#2563eb"}
      />

      <div style={{ marginTop: "9px", fontSize: "12px", color: "#64748b" }}>
        Target: {target}% · {description}
      </div>

      <div
        style={{
          marginTop: "8px",
          fontSize: "12px",
          fontWeight: 600,
          color: achieved ? "#15803d" : "#b45309",
        }}
      >
        {achieved ? "Target achieved" : "Target not yet achieved"}
      </div>
    </div>
  );
}

function FurnitureRoomAssignmentOptimizationPerformanceDashboard({
  furniture,
}: Props) {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("All");
  const [sortOrder, setSortOrder] = useState("Newest");

  const data = useMemo(() => {
    const history = readArray<OptimizationSnapshot>(HISTORY_KEY)
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.createdAt === "string" &&
          typeof item.score === "number"
      )
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() -
          new Date(b.createdAt).getTime()
      );

    const goals = readGoals();

    const achievements = readArray<AchievementRecord>(
      ACHIEVEMENTS_KEY
    );

    return { history, goals, achievements };
  }, [refreshVersion, furniture.length]);

  const filteredHistory = useMemo(() => {
    let result = [...data.history];

    if (period !== "All") {
      const days = Number(period);
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

      result = result.filter(
        (item) => new Date(item.createdAt).getTime() >= cutoff
      );
    }

    if (search.trim()) {
      const term = search.toLowerCase();

      result = result.filter(
        (item) =>
          item.title.toLowerCase().includes(term) ||
          formatDate(item.createdAt).toLowerCase().includes(term)
      );
    }

    if (sortOrder === "Newest") {
      result.reverse();
    } else if (sortOrder === "Highest score") {
      result.sort((a, b) => b.score - a.score);
    } else if (sortOrder === "Lowest score") {
      result.sort((a, b) => a.score - b.score);
    }

    return result;
  }, [data.history, period, search, sortOrder]);

  const latest = data.history[data.history.length - 1];
  const previous =
    data.history.length > 1
      ? data.history[data.history.length - 2]
      : undefined;

  const best = data.history.length
    ? Math.max(...data.history.map((item) => item.score))
    : 0;

  const lowest = data.history.length
    ? Math.min(...data.history.map((item) => item.score))
    : 0;

  const average = data.history.length
    ? data.history.reduce((sum, item) => sum + item.score, 0) /
      data.history.length
    : 0;

  const latestCoverage = latest ? getCoverage(latest) : 0;
  const latestPlanner = latest ? getPlannerProgress(latest) : 0;

  const scoreChange =
    latest && previous ? latest.score - previous.score : 0;

  const coverageChange =
    latest && previous
      ? latestCoverage - getCoverage(previous)
      : 0;

  const plannerChange =
    latest && previous
      ? latestPlanner - getPlannerProgress(previous)
      : 0;

  const achievedCount = data.achievements.filter(
    (item) => item.achieved
  ).length;

  const latestRooms = latest?.rooms ?? [];

  const exportCSV = () => {
    const headers = [
      "Title",
      "Date",
      "Optimization Score",
      "Total Furniture",
      "Assigned Furniture",
      "Unassigned Furniture",
      "Assignment Coverage",
      "Total Planner Actions",
      "Completed Actions",
      "Reviewed Actions",
      "Pending Actions",
      "Planner Progress",
    ];

    const rows = filteredHistory.map((item) => [
      item.title,
      item.createdAt,
      item.score,
      item.totalFurniture,
      item.assignedFurniture,
      item.unassignedFurniture,
      getCoverage(item),
      item.totalActions,
      item.completedActions,
      item.reviewedActions,
      item.pendingActions,
      getPlannerProgress(item),
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => {
            const text = String(value ?? "");
            return `"${text.replace(/"/g, '""')}"`;
          })
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "optimization-performance-dashboard.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div
      style={{
        padding: "24px",
        display: "flex",
        flexDirection: "column",
        gap: "22px",
        color: "#111827",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          alignItems: "center",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "25px" }}>
            Furniture Room Assignment Optimization Performance
          </h2>

          <p style={{ color: "#64748b", marginBottom: 0 }}>
            Track optimization scores, assignment coverage, planner
            progress and goal achievements.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            style={buttonStyle}
            onClick={() => setRefreshVersion((value) => value + 1)}
          >
            Refresh Data
          </button>

          <button
            style={{ ...buttonStyle, background: "#15803d" }}
            onClick={exportCSV}
            disabled={filteredHistory.length === 0}
          >
            Export CSV
          </button>
        </div>
      </div>

      {data.history.length === 0 ? (
        <div style={cardStyle}>
          <h3>No optimization history found</h3>
          <p style={{ color: "#64748b" }}>
            Save at least one optimization snapshot using the Day 105
            Optimization History component. Then refresh this dashboard.
          </p>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "14px",
            }}
          >
            <div style={cardStyle}>
              <div style={{ color: "#64748b", fontSize: "13px" }}>
                Latest Optimization Score
              </div>
              <div style={{ fontSize: "30px", fontWeight: 700, marginTop: 8 }}>
                {latest?.score.toFixed(1)}%
              </div>
              <div style={{ color: "#64748b", fontSize: "12px" }}>
                {latest ? formatDate(latest.createdAt) : ""}
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ color: "#64748b", fontSize: "13px" }}>
                Average Score
              </div>
              <div style={{ fontSize: "30px", fontWeight: 700, marginTop: 8 }}>
                {average.toFixed(1)}%
              </div>
              <div style={{ color: "#64748b", fontSize: "12px" }}>
                Across {data.history.length} snapshots
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ color: "#64748b", fontSize: "13px" }}>
                Best Recorded Score
              </div>
              <div style={{ fontSize: "30px", fontWeight: 700, marginTop: 8 }}>
                {best.toFixed(1)}%
              </div>
              <div style={{ color: "#64748b", fontSize: "12px" }}>
                Highest historical result
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ color: "#64748b", fontSize: "13px" }}>
                Lowest Recorded Score
              </div>
              <div style={{ fontSize: "30px", fontWeight: 700, marginTop: 8 }}>
                {lowest.toFixed(1)}%
              </div>
              <div style={{ color: "#64748b", fontSize: "12px" }}>
                Lowest historical result
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ color: "#64748b", fontSize: "13px" }}>
                Goal Achievements
              </div>
              <div style={{ fontSize: "30px", fontWeight: 700, marginTop: 8 }}>
                {achievedCount}
              </div>
              <div style={{ color: "#64748b", fontSize: "12px" }}>
                Recorded successful evaluations
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ color: "#64748b", fontSize: "13px" }}>
                Furniture in Current Project
              </div>
              <div style={{ fontSize: "30px", fontWeight: 700, marginTop: 8 }}>
                {furniture.length}
              </div>
              <div style={{ color: "#64748b", fontSize: "12px" }}>
                Current project furniture count
              </div>
            </div>
          </div>

          <div>
            <h3>Latest Performance Against Goals</h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "14px",
              }}
            >
              <MetricCard
                title="Optimization Score"
                value={latest?.score ?? 0}
                target={data.goals.scoreTarget}
                description="Overall optimization score"
              />

              <MetricCard
                title="Assignment Coverage"
                value={latestCoverage}
                target={data.goals.coverageTarget}
                description="Furniture assigned to rooms"
              />

              <MetricCard
                title="Planner Progress"
                value={latestPlanner}
                target={data.goals.plannerTarget}
                description="Completed and reviewed actions"
              />
            </div>
          </div>

          <div style={cardStyle}>
            <h3 style={{ marginTop: 0 }}>Change Since Previous Snapshot</h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "16px",
              }}
            >
              <div>
                <div style={{ color: "#64748b", fontSize: "13px" }}>
                  Score Change
                </div>
                <strong style={{ fontSize: "23px" }}>
                  {previous ? `${formatChange(scoreChange)} points` : "N/A"}
                </strong>
              </div>

              <div>
                <div style={{ color: "#64748b", fontSize: "13px" }}>
                  Coverage Change
                </div>
                <strong style={{ fontSize: "23px" }}>
                  {previous ? `${formatChange(coverageChange)} points` : "N/A"}
                </strong>
              </div>

              <div>
                <div style={{ color: "#64748b", fontSize: "13px" }}>
                  Planner Change
                </div>
                <strong style={{ fontSize: "23px" }}>
                  {previous ? `${formatChange(plannerChange)} points` : "N/A"}
                </strong>
              </div>
            </div>

            <p style={{ color: "#64748b", fontSize: "12px" }}>
              Positive values indicate improvement. Negative values indicate
              a decrease compared with the previous saved snapshot.
            </p>
          </div>

          <div style={cardStyle}>
            <h3 style={{ marginTop: 0 }}>Optimization Score Trend</h3>

            <div
              style={{
                display: "flex",
                alignItems: "end",
                gap: "10px",
                height: "190px",
                overflowX: "auto",
                padding: "10px 4px",
                borderBottom: "1px solid #e5e7eb",
              }}
            >
              {data.history.map((item, index) => {
                const score = Math.max(0, Math.min(100, item.score));

                return (
                  <div
                    key={item.id}
                    title={`${item.title}: ${item.score.toFixed(1)}%`}
                    style={{
                      minWidth: "38px",
                      flex: 1,
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "end",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    <span style={{ fontSize: "10px", color: "#475569" }}>
                      {item.score.toFixed(0)}%
                    </span>

                    <div
                      style={{
                        width: "100%",
                        maxWidth: "48px",
                        height: `${score}%`,
                        minHeight: "3px",
                        background:
                          index === data.history.length - 1
                            ? "#16a34a"
                            : "#3b82f6",
                        borderRadius: "5px 5px 0 0",
                      }}
                    />

                    <span style={{ fontSize: "10px", color: "#64748b" }}>
                      {index + 1}
                    </span>
                  </div>
                );
              })}
            </div>

            <p style={{ color: "#64748b", fontSize: "12px" }}>
              Each bar represents one saved optimization snapshot, ordered
              from oldest to newest.
            </p>
          </div>

          <div style={cardStyle}>
            <h3 style={{ marginTop: 0 }}>Latest Room Distribution</h3>

            {latestRooms.length === 0 ? (
              <p style={{ color: "#64748b" }}>
                No room distribution was saved in the latest snapshot.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "12px" }}>
                {latestRooms.map((room) => {
                  const total = latest?.totalFurniture ?? 0;
                  const percentage =
                    total > 0 ? (room.count / total) * 100 : 0;

                  return (
                    <div key={room.room}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "10px",
                        }}
                      >
                        <strong>{room.room}</strong>
                        <span style={{ color: "#64748b" }}>
                          {room.count} furniture items
                        </span>
                      </div>

                      <ProgressBar value={percentage} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div style={cardStyle}>
            <h3 style={{ marginTop: 0 }}>Optimization History</h3>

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
                placeholder="Search snapshot title or date..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <select
                style={inputStyle}
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              >
                <option value="All">All time</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
                <option value="365">Last 365 days</option>
              </select>

              <select
                style={inputStyle}
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
              >
                <option value="Newest">Newest first</option>
                <option value="Highest score">Highest score</option>
                <option value="Lowest score">Lowest score</option>
              </select>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: "650px",
                }}
              >
                <thead>
                  <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                    {[
                      "Snapshot",
                      "Date",
                      "Score",
                      "Coverage",
                      "Planner Progress",
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {filteredHistory.map((item) => (
                    <tr key={item.id}>
                      <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                        {item.title}
                      </td>
                      <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                        {formatDate(item.createdAt)}
                      </td>
                      <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                        {item.score.toFixed(1)}%
                      </td>
                      <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                        {getCoverage(item)}%
                      </td>
                      <td style={{ padding: "12px", borderBottom: "1px solid #e5e7eb" }}>
                        {getPlannerProgress(item)}%
                      </td>
                    </tr>
                  ))}

                  {filteredHistory.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        style={{ padding: "18px", textAlign: "center" }}
                      >
                        No matching snapshots found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationPerformanceDashboard;
