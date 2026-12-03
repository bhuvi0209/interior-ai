
import { useMemo, useState } from "react";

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
  roomReviewCount?: number;
  rooms?: RoomSummary[];
}

const HISTORY_KEY = "interior-ai-room-optimization-history";

const cardStyle: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: "12px",
  padding: "18px",
  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
};

const buttonStyle: React.CSSProperties = {
  padding: "10px 15px",
  border: "none",
  borderRadius: "7px",
  background: "#2563eb",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

const selectStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px",
  border: "1px solid #d1d5db",
  borderRadius: "7px",
  background: "#ffffff",
};

function readHistory(): OptimizationSnapshot[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);

    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is OptimizationSnapshot => {
      return (
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.createdAt === "string" &&
        typeof item.score === "number"
      );
    });
  } catch (error) {
    console.error("Unable to read optimization history:", error);
    return [];
  }
}

function safeNumber(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : 0;
}

function getCoverage(snapshot: OptimizationSnapshot): number {
  const total = safeNumber(snapshot.totalFurniture);
  const assigned = safeNumber(snapshot.assignedFurniture);

  if (total <= 0) return 0;

  return Math.min(100, Math.max(0, (assigned / total) * 100));
}

function getPlannerProgress(snapshot: OptimizationSnapshot): number {
  const total = safeNumber(snapshot.totalActions);

  if (total <= 0) return 100;

  const completed = safeNumber(snapshot.completedActions);
  const reviewed = safeNumber(snapshot.reviewedActions);

  return Math.min(
    100,
    Math.max(0, ((completed + reviewed * 0.5) / total) * 100)
  );
}

function formatDate(value: string): string {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unknown date"
    : date.toLocaleString();
}

function formatDifference(
  value: number,
  suffix = "points"
): string {
  const sign = value > 0 ? "+" : "";

  return `${sign}${value.toFixed(1)} ${suffix}`;
}

function DifferenceLabel({
  value,
  suffix = "points",
}: {
  value: number;
  suffix?: string;
}) {
  const color =
    value > 0
      ? "#15803d"
      : value < 0
        ? "#dc2626"
        : "#64748b";

  return (
    <strong style={{ color, fontSize: "13px" }}>
      {formatDifference(value, suffix)}
    </strong>
  );
}

function ComparisonMetric({
  title,
  firstValue,
  secondValue,
  suffix = "",
  higherIsBetter = true,
}: {
  title: string;
  firstValue: number;
  secondValue: number;
  suffix?: string;
  higherIsBetter?: boolean;
}) {
  const delta = secondValue - firstValue;

  const improvement =
    higherIsBetter ? delta >= 0 : delta <= 0;

  return (
    <div style={cardStyle}>
      <div style={{ color: "#64748b", fontSize: "13px" }}>
        {title}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "12px",
          marginTop: "14px",
        }}
      >
        <div>
          <div style={{ color: "#94a3b8", fontSize: "11px" }}>
            First snapshot
          </div>

          <div style={{ fontSize: "22px", fontWeight: 700 }}>
            {firstValue.toFixed(1)}
            {suffix}
          </div>
        </div>

        <div>
          <div style={{ color: "#94a3b8", fontSize: "11px" }}>
            Second snapshot
          </div>

          <div style={{ fontSize: "22px", fontWeight: 700 }}>
            {secondValue.toFixed(1)}
            {suffix}
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: "12px",
          display: "flex",
          justifyContent: "space-between",
          gap: "8px",
          flexWrap: "wrap",
        }}
      >
        <DifferenceLabel
          value={delta}
          suffix={suffix || "points"}
        />

        <span
          style={{
            color: improvement ? "#15803d" : "#dc2626",
            fontSize: "12px",
            fontWeight: 600,
          }}
        >
          {improvement ? "Improved / unchanged" : "Decreased"}
        </span>
      </div>
    </div>
  );
}

function FurnitureRoomAssignmentOptimizationComparisonDashboard() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [firstId, setFirstId] = useState("");
  const [secondId, setSecondId] = useState("");

  const history = useMemo(() => {
    return readHistory().sort(
      (a, b) =>
        new Date(a.createdAt).getTime() -
        new Date(b.createdAt).getTime()
    );
  }, [refreshVersion]);

  // Automatically choose the oldest and newest snapshots.
  const first =
    history.find((item) => item.id === firstId) ?? history[0];

  const second =
    history.find((item) => item.id === secondId) ??
    (history.length > 1 ? history[history.length - 1] : undefined);

  const roomComparison = useMemo(() => {
    if (!first || !second) return [];

    const roomNames = new Set([
      ...(first.rooms ?? []).map((room) => room.room),
      ...(second.rooms ?? []).map((room) => room.room),
    ]);

    return Array.from(roomNames)
      .sort()
      .map((room) => {
        const firstCount =
          first.rooms?.find((item) => item.room === room)?.count ?? 0;

        const secondCount =
          second.rooms?.find((item) => item.room === room)?.count ?? 0;

        return {
          room,
          firstCount,
          secondCount,
          difference: secondCount - firstCount,
        };
      });
  }, [first, second]);

  const exportCSV = () => {
    if (!first || !second || first.id === second.id) return;

    const rows = [
      ["Metric", "First Snapshot", "Second Snapshot", "Difference"],

      [
        "Optimization Score",
        first.score,
        second.score,
        second.score - first.score,
      ],

      [
        "Assignment Coverage",
        getCoverage(first).toFixed(1),
        getCoverage(second).toFixed(1),
        (getCoverage(second) - getCoverage(first)).toFixed(1),
      ],

      [
        "Planner Progress",
        getPlannerProgress(first).toFixed(1),
        getPlannerProgress(second).toFixed(1),
        (
          getPlannerProgress(second) -
          getPlannerProgress(first)
        ).toFixed(1),
      ],

      [
        "Total Furniture",
        first.totalFurniture,
        second.totalFurniture,
        second.totalFurniture - first.totalFurniture,
      ],

      [
        "Assigned Furniture",
        first.assignedFurniture,
        second.assignedFurniture,
        second.assignedFurniture - first.assignedFurniture,
      ],

      [
        "Unassigned Furniture",
        first.unassignedFurniture,
        second.unassignedFurniture,
        second.unassignedFurniture - first.unassignedFurniture,
      ],

      [
        "Total Planner Actions",
        first.totalActions,
        second.totalActions,
        second.totalActions - first.totalActions,
      ],

      [
        "Completed Actions",
        first.completedActions,
        second.completedActions,
        second.completedActions - first.completedActions,
      ],

      [
        "Reviewed Actions",
        first.reviewedActions,
        second.reviewedActions,
        second.reviewedActions - first.reviewedActions,
      ],

      [
        "Pending Actions",
        first.pendingActions,
        second.pendingActions,
        second.pendingActions - first.pendingActions,
      ],

      ...roomComparison.map((room) => [
        `Room: ${room.room}`,
        room.firstCount,
        room.secondCount,
        room.difference,
      ]),
    ];

    const csv = rows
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
    link.download = "furniture-optimization-comparison.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const hasEnoughSnapshots = history.length >= 2;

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
      {/* Header */}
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
          <h2 style={{ fontSize: "25px", margin: 0 }}>
            Furniture Room Assignment Optimization Comparison
          </h2>

          <p style={{ color: "#64748b", marginBottom: 0 }}>
            Compare two saved optimization snapshots and review changes.
          </p>
        </div>

        <button
          style={buttonStyle}
          onClick={() => setRefreshVersion((value) => value + 1)}
        >
          Refresh History
        </button>
      </div>

      {!hasEnoughSnapshots ? (
        <div style={cardStyle}>
          <h3>Two snapshots are required</h3>

          <p style={{ color: "#64748b" }}>
            Save at least two snapshots in the Day 105 Optimization
            History component. Then click Refresh History.
          </p>

          <p>Available snapshots: {history.length}</p>
        </div>
      ) : (
        <>
          {/* Snapshot Selection */}
          <div
            style={{
              ...cardStyle,
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "16px",
            }}
          >
            <div>
              <label
                htmlFor="first-snapshot"
                style={{
                  display: "block",
                  marginBottom: "8px",
                  fontWeight: 600,
                }}
              >
                First snapshot
              </label>

              <select
                id="first-snapshot"
                style={selectStyle}
                value={first?.id ?? ""}
                onChange={(event) => setFirstId(event.target.value)}
              >
                {history.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} — {formatDate(item.createdAt)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="second-snapshot"
                style={{
                  display: "block",
                  marginBottom: "8px",
                  fontWeight: 600,
                }}
              >
                Second snapshot
              </label>

              <select
                id="second-snapshot"
                style={selectStyle}
                value={second?.id ?? ""}
                onChange={(event) => setSecondId(event.target.value)}
              >
                {history.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} — {formatDate(item.createdAt)}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", alignItems: "end" }}>
              <button
                style={{
                  ...buttonStyle,
                  width: "100%",
                  background: "#15803d",
                }}
                onClick={exportCSV}
                disabled={
                  !first ||
                  !second ||
                  first.id === second.id
                }
              >
                Export Comparison CSV
              </button>
            </div>
          </div>

          {first && second && first.id === second.id ? (
            <div style={cardStyle}>
              <strong>Select two different snapshots.</strong>

              <p style={{ color: "#64748b" }}>
                Both selections currently refer to the same saved record.
                Choose a different snapshot in either selector.
              </p>
            </div>
          ) : first && second ? (
            <>
              {/* Selected Snapshots */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "14px",
                }}
              >
                <div style={cardStyle}>
                  <div style={{ color: "#64748b", fontSize: "13px" }}>
                    First Snapshot
                  </div>

                  <h3>{first.title}</h3>

                  <p style={{ color: "#64748b", fontSize: "12px" }}>
                    {formatDate(first.createdAt)}
                  </p>
                </div>

                <div style={cardStyle}>
                  <div style={{ color: "#64748b", fontSize: "13px" }}>
                    Second Snapshot
                  </div>

                  <h3>{second.title}</h3>

                  <p style={{ color: "#64748b", fontSize: "12px" }}>
                    {formatDate(second.createdAt)}
                  </p>
                </div>
              </div>

              {/* Performance Comparison */}
              <div>
                <h3>Performance Comparison</h3>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(250px, 1fr))",
                    gap: "14px",
                  }}
                >
                  <ComparisonMetric
                    title="Optimization Score"
                    firstValue={safeNumber(first.score)}
                    secondValue={safeNumber(second.score)}
                    suffix="%"
                  />

                  <ComparisonMetric
                    title="Assignment Coverage"
                    firstValue={getCoverage(first)}
                    secondValue={getCoverage(second)}
                    suffix="%"
                  />

                  <ComparisonMetric
                    title="Planner Progress"
                    firstValue={getPlannerProgress(first)}
                    secondValue={getPlannerProgress(second)}
                    suffix="%"
                  />
                </div>
              </div>

              {/* Furniture Comparison */}
              <div>
                <h3>Furniture Comparison</h3>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "14px",
                  }}
                >
                  <ComparisonMetric
                    title="Total Furniture"
                    firstValue={safeNumber(first.totalFurniture)}
                    secondValue={safeNumber(second.totalFurniture)}
                  />

                  <ComparisonMetric
                    title="Assigned Furniture"
                    firstValue={safeNumber(first.assignedFurniture)}
                    secondValue={safeNumber(second.assignedFurniture)}
                  />

                  <ComparisonMetric
                    title="Unassigned Furniture"
                    firstValue={safeNumber(first.unassignedFurniture)}
                    secondValue={safeNumber(second.unassignedFurniture)}
                    higherIsBetter={false}
                  />
                </div>
              </div>

              {/* Planner Comparison */}
              <div>
                <h3>Planner Action Comparison</h3>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "14px",
                  }}
                >
                  <ComparisonMetric
                    title="Total Actions"
                    firstValue={safeNumber(first.totalActions)}
                    secondValue={safeNumber(second.totalActions)}
                  />

                  <ComparisonMetric
                    title="Completed Actions"
                    firstValue={safeNumber(first.completedActions)}
                    secondValue={safeNumber(second.completedActions)}
                  />

                  <ComparisonMetric
                    title="Reviewed Actions"
                    firstValue={safeNumber(first.reviewedActions)}
                    secondValue={safeNumber(second.reviewedActions)}
                  />

                  <ComparisonMetric
                    title="Pending Actions"
                    firstValue={safeNumber(first.pendingActions)}
                    secondValue={safeNumber(second.pendingActions)}
                    higherIsBetter={false}
                  />
                </div>
              </div>

              {/* Room Comparison */}
              <div style={cardStyle}>
                <h3 style={{ marginTop: 0 }}>
                  Room Distribution Comparison
                </h3>

                {roomComparison.length === 0 ? (
                  <p style={{ color: "#64748b" }}>
                    Room distribution was not saved in these snapshots.
                  </p>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table
                      style={{
                        width: "100%",
                        minWidth: "500px",
                        borderCollapse: "collapse",
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            textAlign: "left",
                            background: "#f8fafc",
                          }}
                        >
                          <th style={{ padding: "12px" }}>Room</th>
                          <th style={{ padding: "12px" }}>
                            First Snapshot
                          </th>
                          <th style={{ padding: "12px" }}>
                            Second Snapshot
                          </th>
                          <th style={{ padding: "12px" }}>
                            Difference
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {roomComparison.map((room) => (
                          <tr key={room.room}>
                            <td
                              style={{
                                padding: "12px",
                                borderTop: "1px solid #e5e7eb",
                              }}
                            >
                              {room.room}
                            </td>

                            <td
                              style={{
                                padding: "12px",
                                borderTop: "1px solid #e5e7eb",
                              }}
                            >
                              {room.firstCount}
                            </td>

                            <td
                              style={{
                                padding: "12px",
                                borderTop: "1px solid #e5e7eb",
                              }}
                            >
                              {room.secondCount}
                            </td>

                            <td
                              style={{
                                padding: "12px",
                                borderTop: "1px solid #e5e7eb",
                              }}
                            >
                              <DifferenceLabel
                                value={room.difference}
                                suffix="items"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Summary */}
              <div style={cardStyle}>
                <h3 style={{ marginTop: 0 }}>
                  Comparison Summary
                </h3>

                <p>
                  Optimization score changed by{" "}
                  <DifferenceLabel
                    value={second.score - first.score}
                  />.
                </p>

                <p>
                  Assignment coverage changed by{" "}
                  <DifferenceLabel
                    value={
                      getCoverage(second) - getCoverage(first)
                    }
                  />.
                </p>

                <p>
                  Planner progress changed by{" "}
                  <DifferenceLabel
                    value={
                      getPlannerProgress(second) -
                      getPlannerProgress(first)
                    }
                  />.
                </p>

                <p style={{ color: "#64748b", fontSize: "12px" }}>
                  Positive score or progress changes indicate improvement.
                  A decrease in unassigned furniture or pending actions is
                  generally favorable. Room-count changes describe
                  distribution only; they do not prove that a room is
                  overcrowded or optimized.
                </p>
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationComparisonDashboard;
