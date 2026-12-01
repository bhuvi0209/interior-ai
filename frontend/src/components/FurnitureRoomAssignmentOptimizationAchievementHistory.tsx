
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

type MetricType =
  | "Optimization Score"
  | "Assignment Coverage"
  | "Planner Progress";

type FilterType = "All" | "Achieved" | "Not Achieved";

interface HistoryRecord {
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
}

interface OptimizationGoals {
  scoreTarget: number;
  coverageTarget: number;
  plannerTarget: number;
  updatedAt: string;
}

interface AchievementRecord {
  id: string;
  snapshotId: string;
  snapshotTitle: string;
  snapshotDate: string;
  metric: MetricType;
  currentValue: number;
  targetValue: number;
  achieved: boolean;
  recordedAt: string;
}

const HISTORY_KEY = "interior-ai-room-optimization-history";
const GOALS_KEY = "interior-ai-room-optimization-goals";
const ACHIEVEMENT_KEY =
  "interior-ai-room-optimization-achievement-history";

const DEFAULT_GOALS: OptimizationGoals = {
  scoreTarget: 90,
  coverageTarget: 95,
  plannerTarget: 80,
  updatedAt: "",
};

const safeNumber = (value: unknown): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const clampPercentage = (value: number): number => {
  return Math.min(100, Math.max(0, value));
};

const formatDate = (value: string): string => {
  if (!value) return "Unknown date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value: string): string => {
  if (!value) return "Unknown date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleString();
};

const readHistory = (): HistoryRecord[] => {
  try {
    const saved = localStorage.getItem(HISTORY_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is HistoryRecord =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.createdAt === "string"
    );
  } catch (error) {
    console.error("Unable to read optimization history:", error);
    return [];
  }
};

const readGoals = (): OptimizationGoals => {
  try {
    const saved = localStorage.getItem(GOALS_KEY);

    if (!saved) return DEFAULT_GOALS;

    const parsed: unknown = JSON.parse(saved);

    if (!parsed || typeof parsed !== "object") {
      return DEFAULT_GOALS;
    }

    const data = parsed as Partial<OptimizationGoals>;

    const validTarget = (value: unknown, fallback: number) => {
      const number = Number(value);

      if (!Number.isFinite(number) || number < 1 || number > 100) {
        return fallback;
      }

      return number;
    };

    return {
      scoreTarget: validTarget(
        data.scoreTarget,
        DEFAULT_GOALS.scoreTarget
      ),
      coverageTarget: validTarget(
        data.coverageTarget,
        DEFAULT_GOALS.coverageTarget
      ),
      plannerTarget: validTarget(
        data.plannerTarget,
        DEFAULT_GOALS.plannerTarget
      ),
      updatedAt:
        typeof data.updatedAt === "string" ? data.updatedAt : "",
    };
  } catch (error) {
    console.error("Unable to read optimization goals:", error);
    return DEFAULT_GOALS;
  }
};

const readAchievementHistory = (): AchievementRecord[] => {
  try {
    const saved = localStorage.getItem(ACHIEVEMENT_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is AchievementRecord =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.snapshotId === "string" &&
        typeof item.metric === "string" &&
        typeof item.achieved === "boolean"
    );
  } catch (error) {
    console.error("Unable to read achievement history:", error);
    return [];
  }
};

const calculateCoverage = (record: HistoryRecord): number => {
  const total = safeNumber(record.totalFurniture);

  if (total <= 0) return 0;

  return clampPercentage(
    (safeNumber(record.assignedFurniture) / total) * 100
  );
};

const calculatePlannerProgress = (record: HistoryRecord): number => {
  const total = safeNumber(record.totalActions);

  if (total <= 0) return 100;

  const progress =
    safeNumber(record.completedActions) +
    safeNumber(record.reviewedActions) * 0.5;

  return clampPercentage((progress / total) * 100);
};

const getMetricValues = (
  record: HistoryRecord,
  goals: OptimizationGoals
): {
  metric: MetricType;
  currentValue: number;
  targetValue: number;
}[] => {
  return [
    {
      metric: "Optimization Score",
      currentValue: clampPercentage(safeNumber(record.score)),
      targetValue: goals.scoreTarget,
    },
    {
      metric: "Assignment Coverage",
      currentValue: calculateCoverage(record),
      targetValue: goals.coverageTarget,
    },
    {
      metric: "Planner Progress",
      currentValue: calculatePlannerProgress(record),
      targetValue: goals.plannerTarget,
    },
  ];
};

const createAchievementRecords = (
  snapshots: HistoryRecord[],
  goals: OptimizationGoals,
  existing: AchievementRecord[]
): AchievementRecord[] => {
  const existingIds = new Set(existing.map((item) => item.id));
  const newRecords: AchievementRecord[] = [];

  snapshots.forEach((snapshot) => {
    getMetricValues(snapshot, goals).forEach((item) => {
      // Include the target in the ID so a changed goal can be
      // evaluated separately without overwriting older evaluations.
      const id = [
        snapshot.id,
        item.metric,
        item.targetValue,
      ].join("::");

      if (existingIds.has(id)) return;

      newRecords.push({
        id,
        snapshotId: snapshot.id,
        snapshotTitle: snapshot.title || "Untitled snapshot",
        snapshotDate: snapshot.createdAt,
        metric: item.metric,
        currentValue: Number(item.currentValue.toFixed(2)),
        targetValue: item.targetValue,
        achieved: item.currentValue >= item.targetValue,
        recordedAt: new Date().toISOString(),
      });

      existingIds.add(id);
    });
  });

  return [...existing, ...newRecords].sort(
    (a, b) =>
      new Date(a.snapshotDate).getTime() -
      new Date(b.snapshotDate).getTime()
  );
};

const escapeCsv = (value: unknown): string => {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
};

function FurnitureRoomAssignmentOptimizationAchievementHistory({
  furniture,
}: {
  furniture: {
    id: string | number;
    name: string;
    category?: string;
  }[];
}) {
  const [snapshots, setSnapshots] = useState<HistoryRecord[]>(() =>
    readHistory()
  );

  const [goals, setGoals] = useState<OptimizationGoals>(() =>
    readGoals()
  );

  const [records, setRecords] = useState<AchievementRecord[]>(() =>
    readAchievementHistory()
  );

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("All");
  const [selectedMetric, setSelectedMetric] = useState("All");
  const [message, setMessage] = useState("");

  const refreshAndScan = () => {
    const latestSnapshots = readHistory();
    const latestGoals = readGoals();
    const existingRecords = readAchievementHistory();

    const updatedRecords = createAchievementRecords(
      latestSnapshots,
      latestGoals,
      existingRecords
    );

    try {
      localStorage.setItem(
        ACHIEVEMENT_KEY,
        JSON.stringify(updatedRecords)
      );

      setSnapshots(latestSnapshots);
      setGoals(latestGoals);
      setRecords(updatedRecords);

      const added = updatedRecords.length - existingRecords.length;

      setMessage(
        added > 0
          ? `${added} new achievement evaluation(s) recorded.`
          : "History refreshed. No new evaluations were needed."
      );
    } catch (error) {
      console.error("Unable to save achievement history:", error);
      setMessage(
        "Unable to save achievement history. Check your browser storage."
      );
    }
  };

  const summary = useMemo(() => {
    const achieved = records.filter((item) => item.achieved).length;
    const notAchieved = records.length - achieved;

    const scoreRecords = records.filter(
      (item) => item.metric === "Optimization Score"
    );

    const coverageRecords = records.filter(
      (item) => item.metric === "Assignment Coverage"
    );

    const plannerRecords = records.filter(
      (item) => item.metric === "Planner Progress"
    );

    return {
      total: records.length,
      achieved,
      notAchieved,
      score: scoreRecords.filter((item) => item.achieved).length,
      coverage: coverageRecords.filter((item) => item.achieved).length,
      planner: plannerRecords.filter((item) => item.achieved).length,
    };
  }, [records]);

  const firstAchievements = useMemo(() => {
    const metrics: MetricType[] = [
      "Optimization Score",
      "Assignment Coverage",
      "Planner Progress",
    ];

    return metrics.map((metric) => {
      const achievedRecords = records
        .filter(
          (item) => item.metric === metric && item.achieved
        )
        .sort(
          (a, b) =>
            new Date(a.snapshotDate).getTime() -
            new Date(b.snapshotDate).getTime()
        );

      const latestRecord = records
        .filter((item) => item.metric === metric)
        .sort(
          (a, b) =>
            new Date(b.snapshotDate).getTime() -
            new Date(a.snapshotDate).getTime()
        )[0];

      return {
        metric,
        firstDate: achievedRecords[0]?.snapshotDate ?? "",
        latestRecord: latestRecord ?? null,
      };
    });
  }, [records]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...records]
      .filter((record) => {
        const matchesSearch =
          record.snapshotTitle.toLowerCase().includes(query) ||
          record.metric.toLowerCase().includes(query) ||
          formatDate(record.snapshotDate).toLowerCase().includes(query);

        const matchesStatus =
          filter === "All" ||
          (filter === "Achieved" && record.achieved) ||
          (filter === "Not Achieved" && !record.achieved);

        const matchesMetric =
          selectedMetric === "All" ||
          record.metric === selectedMetric;

        return matchesSearch && matchesStatus && matchesMetric;
      })
      .sort(
        (a, b) =>
          new Date(b.snapshotDate).getTime() -
          new Date(a.snapshotDate).getTime()
      );
  }, [records, search, filter, selectedMetric]);

  const exportCsv = () => {
    if (records.length === 0) {
      setMessage("No achievement history is available to export.");
      return;
    }

    const rows = [
      [
        "Snapshot",
        "Snapshot Date",
        "Metric",
        "Current Value",
        "Target Value",
        "Status",
        "Evaluation Recorded",
      ],
      ...records.map((record) => [
        record.snapshotTitle,
        formatDateTime(record.snapshotDate),
        record.metric,
        `${record.currentValue}%`,
        `${record.targetValue}%`,
        record.achieved ? "Achieved" : "Not Achieved",
        formatDateTime(record.recordedAt),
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
    link.download = "furniture-room-optimization-achievements.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const latestGoalStatus = (metric: MetricType) => {
    const item = firstAchievements.find(
      (entry) => entry.metric === metric
    );

    if (!item?.latestRecord) return "No evaluation yet";

    return item.latestRecord.achieved
      ? "Latest snapshot achieved target"
      : "Latest snapshot below target";
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h2 style={styles.heading}>
            Furniture Room Assignment Optimization Achievement History
          </h2>

          <p style={styles.muted}>
            Review when your saved optimization snapshots reached your
            performance goals.
          </p>
        </div>

        <div style={styles.actions}>
          <button
            type="button"
            style={styles.primaryButton}
            onClick={refreshAndScan}
          >
            Scan & Refresh History
          </button>

          <button
            type="button"
            style={styles.secondaryButton}
            onClick={exportCsv}
          >
            Export CSV
          </button>
        </div>
      </div>

      <div style={styles.infoBanner}>
        <strong>Saved snapshots: {snapshots.length}</strong>
        <span>Evaluations recorded: {records.length}</span>
        <span>Current project furniture: {furniture.length}</span>
        <span>Goals last updated: {formatDate(goals.updatedAt)}</span>
      </div>

      {message && (
        <div role="status" style={styles.message}>
          {message}
        </div>
      )}

      <div style={styles.summaryGrid}>
        <div style={styles.summaryCard}>
          <span style={styles.summaryLabel}>Total evaluations</span>
          <strong style={styles.summaryValue}>{summary.total}</strong>
        </div>

        <div style={styles.summaryCard}>
          <span style={styles.summaryLabel}>Targets achieved</span>
          <strong style={{ ...styles.summaryValue, color: "#15803d" }}>
            {summary.achieved}
          </strong>
        </div>

        <div style={styles.summaryCard}>
          <span style={styles.summaryLabel}>Targets not achieved</span>
          <strong style={{ ...styles.summaryValue, color: "#b45309" }}>
            {summary.notAchieved}
          </strong>
        </div>

        <div style={styles.summaryCard}>
          <span style={styles.summaryLabel}>Achievement rate</span>
          <strong style={styles.summaryValue}>
            {summary.total > 0
              ? `${Math.round((summary.achieved / summary.total) * 100)}%`
              : "—"}
          </strong>
        </div>
      </div>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Achievement by Goal</h3>

        <div style={styles.goalGrid}>
          <div style={styles.goalCard}>
            <strong>Optimization Score</strong>
            <p style={styles.goalCount}>
              {summary.score} achieved
            </p>
            <p style={styles.muted}>
              Target: {goals.scoreTarget}%
            </p>
            <p style={styles.statusText}>
              {latestGoalStatus("Optimization Score")}
            </p>
          </div>

          <div style={styles.goalCard}>
            <strong>Assignment Coverage</strong>
            <p style={styles.goalCount}>
              {summary.coverage} achieved
            </p>
            <p style={styles.muted}>
              Target: {goals.coverageTarget}%
            </p>
            <p style={styles.statusText}>
              {latestGoalStatus("Assignment Coverage")}
            </p>
          </div>

          <div style={styles.goalCard}>
            <strong>Planner Progress</strong>
            <p style={styles.goalCount}>
              {summary.planner} achieved
            </p>
            <p style={styles.muted}>
              Target: {goals.plannerTarget}%
            </p>
            <p style={styles.statusText}>
              {latestGoalStatus("Planner Progress")}
            </p>
          </div>
        </div>
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>First Achievement Dates</h3>

        <p style={styles.muted}>
          The first saved snapshot that reached each current goal target.
        </p>

        <div style={styles.firstAchievementGrid}>
          {firstAchievements.map((item) => (
            <div key={item.metric} style={styles.firstAchievementCard}>
              <strong>{item.metric}</strong>

              <span style={styles.firstDate}>
                {item.firstDate
                  ? formatDate(item.firstDate)
                  : "Not achieved yet"}
              </span>

              <span style={styles.muted}>
                {item.latestRecord
                  ? `Latest value: ${item.latestRecord.currentValue}%`
                  : "No evaluation recorded"}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.historyHeader}>
          <div>
            <h3 style={styles.sectionTitle}>Achievement Records</h3>
            <p style={styles.muted}>
              Search and filter your goal evaluation history.
            </p>
          </div>

          <div style={styles.filters}>
            <input
              style={styles.searchInput}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search snapshots or metrics..."
            />

            <select
              style={styles.select}
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as FilterType)
              }
            >
              <option value="All">All statuses</option>
              <option value="Achieved">Achieved</option>
              <option value="Not Achieved">Not achieved</option>
            </select>

            <select
              style={styles.select}
              value={selectedMetric}
              onChange={(event) =>
                setSelectedMetric(event.target.value)
              }
            >
              <option value="All">All metrics</option>
              <option value="Optimization Score">
                Optimization Score
              </option>
              <option value="Assignment Coverage">
                Assignment Coverage
              </option>
              <option value="Planner Progress">
                Planner Progress
              </option>
            </select>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div style={styles.emptyState}>
            <strong>No achievement records found.</strong>
            <p style={styles.muted}>
              Click Scan & Refresh History to evaluate your saved
              snapshots against your Day 107 goals.
            </p>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Snapshot</th>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Metric</th>
                  <th style={styles.th}>Current</th>
                  <th style={styles.th}>Target</th>
                  <th style={styles.th}>Status</th>
                </tr>
              </thead>

              <tbody>
                {filteredRecords.map((record) => (
                  <tr key={record.id}>
                    <td style={styles.td}>
                      {record.snapshotTitle}
                    </td>

                    <td style={styles.td}>
                      {formatDate(record.snapshotDate)}
                    </td>

                    <td style={styles.td}>
                      {record.metric}
                    </td>

                    <td style={styles.td}>
                      {record.currentValue.toFixed(1)}%
                    </td>

                    <td style={styles.td}>
                      {record.targetValue}%
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.statusBadge,
                          background: record.achieved
                            ? "#dcfce7"
                            : "#fef3c7",
                          color: record.achieved
                            ? "#166534"
                            : "#92400e",
                        }}
                      >
                        {record.achieved
                          ? "Achieved"
                          : "Not Achieved"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p style={styles.footerNote}>
        Achievement records are saved in browser localStorage. Each
        snapshot is evaluated once per metric and target value. If you
        change a Day 107 target, scanning again creates a separate
        evaluation for that new target while retaining earlier records.
        These records are evaluations, not automatic changes to your
        furniture assignments.
      </p>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  container: {
    padding: "24px",
    display: "flex",
    flexDirection: "column",
    gap: "20px",
    color: "#1f2937",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "14px",
  },
  heading: {
    fontSize: "23px",
    margin: "0 0 8px",
  },
  muted: {
    color: "#6b7280",
    fontSize: "13px",
    lineHeight: 1.5,
    margin: "6px 0",
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "9px",
  },
  primaryButton: {
    border: "none",
    borderRadius: "7px",
    padding: "10px 15px",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryButton: {
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    padding: "10px 15px",
    background: "#ffffff",
    color: "#374151",
    fontWeight: 700,
    cursor: "pointer",
  },
  infoBanner: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px 20px",
    padding: "14px",
    border: "1px solid #bfdbfe",
    borderRadius: "8px",
    background: "#eff6ff",
    color: "#1e40af",
    fontSize: "13px",
  },
  message: {
    padding: "11px 14px",
    borderRadius: "7px",
    background: "#f0fdf4",
    color: "#166534",
    fontSize: "13px",
  },
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "13px",
  },
  summaryCard: {
    display: "flex",
    flexDirection: "column",
    gap: "9px",
    padding: "17px",
    border: "1px solid #e5e7eb",
    borderRadius: "9px",
    background: "#ffffff",
  },
  summaryLabel: {
    color: "#6b7280",
    fontSize: "12px",
  },
  summaryValue: {
    fontSize: "27px",
    color: "#111827",
  },
  section: {
    padding: "19px",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    background: "#ffffff",
  },
  sectionTitle: {
    fontSize: "18px",
    margin: "0 0 8px",
  },
  goalGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "12px",
    marginTop: "15px",
  },
  goalCard: {
    padding: "15px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    background: "#f9fafb",
    fontSize: "14px",
  },
  goalCount: {
    fontSize: "23px",
    fontWeight: 700,
    margin: "13px 0 5px",
    color: "#15803d",
  },
  statusText: {
    color: "#374151",
    fontSize: "12px",
    lineHeight: 1.5,
  },
  firstAchievementGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "12px",
    marginTop: "14px",
  },
  firstAchievementCard: {
    display: "flex",
    flexDirection: "column",
    gap: "9px",
    padding: "15px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    background: "#ffffff",
    fontSize: "13px",
  },
  firstDate: {
    fontSize: "17px",
    fontWeight: 700,
    color: "#166534",
  },
  historyHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
  },
  filters: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
  },
  searchInput: {
    padding: "9px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    minWidth: "190px",
  },
  select: {
    padding: "9px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    background: "#ffffff",
  },
  tableWrapper: {
    width: "100%",
    overflowX: "auto",
    marginTop: "15px",
  },
  table: {
    width: "100%",
    minWidth: "700px",
    borderCollapse: "collapse",
    fontSize: "13px",
  },
  th: {
    padding: "12px",
    textAlign: "left",
    background: "#f3f4f6",
    borderBottom: "1px solid #e5e7eb",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "12px",
    borderBottom: "1px solid #e5e7eb",
  },
  statusBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "20px",
    fontSize: "11px",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  emptyState: {
    padding: "25px",
    marginTop: "12px",
    textAlign: "center",
    border: "1px dashed #cbd5e1",
    borderRadius: "8px",
    background: "#f9fafb",
  },
  footerNote: {
    margin: 0,
    color: "#6b7280",
    fontSize: "12px",
    lineHeight: 1.6,
  },
};

export default FurnitureRoomAssignmentOptimizationAchievementHistory;
