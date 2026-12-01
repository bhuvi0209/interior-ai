
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

type MetricType =
  | "Optimization Score"
  | "Assignment Coverage"
  | "Planner Progress"
  | "Room Distribution";

type Priority = "High" | "Medium" | "Low";
type ReviewStatus = "New" | "Reviewed" | "Dismissed";

interface HistoryRoom {
  room: string;
  count: number;
}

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
  rooms: HistoryRoom[];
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
  metric: string;
  currentValue: number;
  targetValue: number;
  achieved: boolean;
  recordedAt: string;
}

interface Recommendation {
  id: string;
  metric: MetricType;
  title: string;
  description: string;
  currentValue: number;
  targetValue: number;
  gap: number;
  priority: Priority;
  action: string;
  repeatedFailures: number;
}

interface ReviewStatuses {
  [recommendationId: string]: ReviewStatus;
}

const HISTORY_KEY = "interior-ai-room-optimization-history";
const GOALS_KEY = "interior-ai-room-optimization-goals";
const ACHIEVEMENT_KEY =
  "interior-ai-room-optimization-achievement-history";
const REVIEW_KEY =
  "interior-ai-room-optimization-insights-reviews";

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

const clamp = (value: number): number =>
  Math.min(100, Math.max(0, value));

const formatDate = (value: string): string => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;

    return JSON.parse(saved) as T;
  } catch (error) {
    console.error(`Unable to read ${key}:`, error);
    return fallback;
  }
};

const readHistory = (): HistoryRecord[] => {
  const parsed = readJson<unknown>(HISTORY_KEY, []);

  if (!Array.isArray(parsed)) return [];

  return parsed.filter(
    (item): item is HistoryRecord =>
      item !== null &&
      typeof item === "object" &&
      typeof item.id === "string" &&
      typeof item.createdAt === "string"
  );
};

const readGoals = (): OptimizationGoals => {
  const parsed = readJson<Partial<OptimizationGoals>>(
    GOALS_KEY,
    DEFAULT_GOALS
  );

  const validTarget = (value: unknown, fallback: number) => {
    const number = Number(value);

    if (!Number.isFinite(number) || number < 1 || number > 100) {
      return fallback;
    }

    return number;
  };

  return {
    scoreTarget: validTarget(
      parsed.scoreTarget,
      DEFAULT_GOALS.scoreTarget
    ),
    coverageTarget: validTarget(
      parsed.coverageTarget,
      DEFAULT_GOALS.coverageTarget
    ),
    plannerTarget: validTarget(
      parsed.plannerTarget,
      DEFAULT_GOALS.plannerTarget
    ),
    updatedAt:
      typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
  };
};

const readAchievements = (): AchievementRecord[] => {
  const parsed = readJson<unknown>(ACHIEVEMENT_KEY, []);

  if (!Array.isArray(parsed)) return [];

  return parsed.filter(
    (item): item is AchievementRecord =>
      item !== null &&
      typeof item === "object" &&
      typeof item.id === "string" &&
      typeof item.metric === "string" &&
      typeof item.achieved === "boolean"
  );
};

const readReviewStatuses = (): ReviewStatuses => {
  const parsed = readJson<unknown>(REVIEW_KEY, {});

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }

  return parsed as ReviewStatuses;
};

const calculateCoverage = (record: HistoryRecord): number => {
  const total = safeNumber(record.totalFurniture);

  if (total <= 0) return 0;

  return clamp(
    (safeNumber(record.assignedFurniture) / total) * 100
  );
};

const calculatePlannerProgress = (record: HistoryRecord): number => {
  const total = safeNumber(record.totalActions);

  if (total <= 0) return 100;

  const progress =
    safeNumber(record.completedActions) +
    safeNumber(record.reviewedActions) * 0.5;

  return clamp((progress / total) * 100);
};

const calculateRepeatedFailures = (
  achievements: AchievementRecord[],
  metric: string,
  target: number
): number => {
  return achievements.filter(
    (item) =>
      item.metric === metric &&
      Number(item.targetValue) === target &&
      item.achieved === false
  ).length;
};

const priorityFromGap = (gap: number): Priority => {
  if (gap >= 20) return "High";
  if (gap >= 8) return "Medium";
  return "Low";
};

const escapeCsv = (value: unknown): string => {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
};

function FurnitureRoomAssignmentOptimizationInsights({
  furniture,
}: {
  furniture: {
    id: string | number;
    name: string;
    category?: string;
  }[];
}) {
  const [history, setHistory] = useState<HistoryRecord[]>(() =>
    readHistory()
  );

  const [goals, setGoals] = useState<OptimizationGoals>(() =>
    readGoals()
  );

  const [achievements, setAchievements] = useState<
    AchievementRecord[]
  >(() => readAchievements());

  const [reviewStatuses, setReviewStatuses] =
    useState<ReviewStatuses>(() => readReviewStatuses());

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [metricFilter, setMetricFilter] = useState("All");
  const [message, setMessage] = useState("");

  const latest = useMemo(() => {
    if (history.length === 0) return null;

    return [...history].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    )[0];
  }, [history]);

  const recommendations = useMemo<Recommendation[]>(() => {
    if (!latest) return [];

    const results: Recommendation[] = [];

    const score = clamp(safeNumber(latest.score));
    const coverage = calculateCoverage(latest);
    const planner = calculatePlannerProgress(latest);

    const scoreGap = Math.max(0, goals.scoreTarget - score);
    const coverageGap = Math.max(
      0,
      goals.coverageTarget - coverage
    );
    const plannerGap = Math.max(
      0,
      goals.plannerTarget - planner
    );

    const scoreFailures = calculateRepeatedFailures(
      achievements,
      "Optimization Score",
      goals.scoreTarget
    );

    const coverageFailures = calculateRepeatedFailures(
      achievements,
      "Assignment Coverage",
      goals.coverageTarget
    );

    const plannerFailures = calculateRepeatedFailures(
      achievements,
      "Planner Progress",
      goals.plannerTarget
    );

    if (scoreGap > 0) {
      results.push({
        id: "optimization-score",
        metric: "Optimization Score",
        title: "Improve the overall optimization score",
        description:
          `Your latest score is ${score.toFixed(1)}%, which is ${scoreGap.toFixed(1)} percentage points below your ${goals.scoreTarget}% target.`,
        currentValue: score,
        targetValue: goals.scoreTarget,
        gap: scoreGap,
        priority: priorityFromGap(scoreGap),
        action:
          "Review your room assignments, revisit the optimization planner and complete outstanding improvement actions.",
        repeatedFailures: scoreFailures,
      });
    }

    if (coverageGap > 0) {
      results.push({
        id: "assignment-coverage",
        metric: "Assignment Coverage",
        title: "Assign more furniture to rooms",
        description:
          `Your assignment coverage is ${coverage.toFixed(1)}%, which is ${coverageGap.toFixed(1)} percentage points below your ${goals.coverageTarget}% target.`,
        currentValue: coverage,
        targetValue: goals.coverageTarget,
        gap: coverageGap,
        priority: priorityFromGap(coverageGap),
        action:
          "Review unassigned furniture and use the room assignment planner to identify suitable destinations.",
        repeatedFailures: coverageFailures,
      });
    }

    if (plannerGap > 0) {
      results.push({
        id: "planner-progress",
        metric: "Planner Progress",
        title: "Complete more optimization planner actions",
        description:
          `Your planner progress is ${planner.toFixed(1)}%, which is ${plannerGap.toFixed(1)} percentage points below your ${goals.plannerTarget}% target.`,
        currentValue: planner,
        targetValue: goals.plannerTarget,
        gap: plannerGap,
        priority: priorityFromGap(plannerGap),
        action:
          "Review pending planner recommendations and mark actions as reviewed or completed when appropriate.",
        repeatedFailures: plannerFailures,
      });
    }

    const rooms = Array.isArray(latest.rooms) ? latest.rooms : [];
    const crowdedRooms = rooms.filter(
      (room) => safeNumber(room.count) >= 5
    );

    crowdedRooms.forEach((room) => {
      const count = safeNumber(room.count);

      results.push({
        id: `room-distribution-${room.room}`,
        metric: "Room Distribution",
        title: `Review furniture distribution in ${room.room}`,
        description:
          `${room.room} has ${count} assigned furniture items in the latest snapshot. Review whether the room layout has enough usable space.`,
        currentValue: count,
        targetValue: 4,
        gap: Math.max(0, count - 4),
        priority: count >= 8 ? "High" : "Medium",
        action:
          "Inspect the room layout and verify clearances, walkways and furniture dimensions before making changes.",
        repeatedFailures: 0,
      });
    });

    if (results.length === 0) {
      results.push({
        id: "all-goals-achieved",
        metric: "Optimization Score",
        title: "All performance targets achieved",
        description:
          "Your latest saved snapshot meets or exceeds all three configured performance targets.",
        currentValue: 100,
        targetValue: 100,
        gap: 0,
        priority: "Low",
        action:
          "Continue saving snapshots to monitor whether your performance remains consistent.",
        repeatedFailures: 0,
      });
    }

    return results.sort((a, b) => {
      const priorityOrder: Record<Priority, number> = {
        High: 0,
        Medium: 1,
        Low: 2,
      };

      return (
        priorityOrder[a.priority] - priorityOrder[b.priority] ||
        b.gap - a.gap
      );
    });
  }, [latest, goals, achievements]);

  const filteredRecommendations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return recommendations.filter((item) => {
      const status = reviewStatuses[item.id] ?? "New";

      const matchesSearch =
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.metric.toLowerCase().includes(query);

      const matchesPriority =
        priorityFilter === "All" ||
        item.priority === priorityFilter;

      const matchesStatus =
        statusFilter === "All" || status === statusFilter;

      const matchesMetric =
        metricFilter === "All" || item.metric === metricFilter;

      return (
        matchesSearch &&
        matchesPriority &&
        matchesStatus &&
        matchesMetric
      );
    });
  }, [
    recommendations,
    search,
    priorityFilter,
    statusFilter,
    metricFilter,
    reviewStatuses,
  ]);

  const counts = useMemo(() => {
    const high = recommendations.filter(
      (item) => item.priority === "High"
    ).length;

    const medium = recommendations.filter(
      (item) => item.priority === "Medium"
    ).length;

    const low = recommendations.filter(
      (item) => item.priority === "Low"
    ).length;

    const reviewed = recommendations.filter(
      (item) => reviewStatuses[item.id] === "Reviewed"
    ).length;

    const dismissed = recommendations.filter(
      (item) => reviewStatuses[item.id] === "Dismissed"
    ).length;

    const newCount = recommendations.filter(
      (item) => !reviewStatuses[item.id] ||
        reviewStatuses[item.id] === "New"
    ).length;

    return { high, medium, low, reviewed, dismissed, newCount };
  }, [recommendations, reviewStatuses]);

  const refreshData = () => {
    setHistory(readHistory());
    setGoals(readGoals());
    setAchievements(readAchievements());
    setReviewStatuses(readReviewStatuses());
    setMessage("Optimization insights refreshed.");
  };

  const updateReviewStatus = (
    recommendationId: string,
    status: ReviewStatus
  ) => {
    const updated = {
      ...reviewStatuses,
      [recommendationId]: status,
    };

    try {
      localStorage.setItem(REVIEW_KEY, JSON.stringify(updated));
      setReviewStatuses(updated);
      setMessage(`Recommendation marked as ${status.toLowerCase()}.`);
    } catch (error) {
      console.error("Unable to save recommendation status:", error);
      setMessage("Unable to save status. Check browser storage.");
    }
  };

  const exportCsv = () => {
    if (recommendations.length === 0) {
      setMessage("No recommendations are available to export.");
      return;
    }

    const rows = [
      [
        "Recommendation",
        "Metric",
        "Current Value",
        "Target Value",
        "Gap",
        "Priority",
        "Review Status",
        "Repeated Failures",
        "Suggested Action",
      ],
      ...recommendations.map((item) => [
        item.title,
        item.metric,
        `${item.currentValue.toFixed(1)}%`,
        `${item.targetValue}%`,
        item.gap.toFixed(1),
        item.priority,
        reviewStatuses[item.id] ?? "New",
        item.repeatedFailures,
        item.action,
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
    link.download = "furniture-room-optimization-insights.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h2 style={styles.heading}>
            Furniture Room Assignment Optimization Insights
          </h2>

          <p style={styles.muted}>
            Identify performance gaps and review recommendations based
            on your saved optimization data.
          </p>
        </div>

        <div style={styles.actions}>
          <button
            type="button"
            style={styles.secondaryButton}
            onClick={refreshData}
          >
            Refresh Data
          </button>

          <button
            type="button"
            style={styles.primaryButton}
            onClick={exportCsv}
          >
            Export CSV
          </button>
        </div>
      </div>

      {message && (
        <div role="status" style={styles.message}>
          {message}
        </div>
      )}

      <div style={styles.infoBanner}>
        <strong>Saved snapshots: {history.length}</strong>
        <span>Achievement evaluations: {achievements.length}</span>
        <span>Current project furniture: {furniture.length}</span>
        <span>
          Latest snapshot:{" "}
          {latest ? formatDate(latest.createdAt) : "Not available"}
        </span>
      </div>

      {!latest ? (
        <div style={styles.emptyState}>
          <h3>No optimization history found</h3>
          <p>
            Save a snapshot using Day 105, save your targets in Day 107,
            and click Refresh Data.
          </p>
        </div>
      ) : (
        <>
          <div style={styles.summaryGrid}>
            <div style={styles.summaryCard}>
              <span style={styles.summaryLabel}>
                Total recommendations
              </span>
              <strong style={styles.summaryValue}>
                {recommendations.length}
              </strong>
            </div>

            <div style={styles.summaryCard}>
              <span style={styles.summaryLabel}>High priority</span>
              <strong style={{ ...styles.summaryValue, color: "#dc2626" }}>
                {counts.high}
              </strong>
            </div>

            <div style={styles.summaryCard}>
              <span style={styles.summaryLabel}>Medium priority</span>
              <strong style={{ ...styles.summaryValue, color: "#b45309" }}>
                {counts.medium}
              </strong>
            </div>

            <div style={styles.summaryCard}>
              <span style={styles.summaryLabel}>Reviewed</span>
              <strong style={{ ...styles.summaryValue, color: "#15803d" }}>
                {counts.reviewed}
              </strong>
            </div>
          </div>

          <section style={styles.section}>
            <h3 style={styles.sectionTitle}>
              Current Performance vs Goals
            </h3>

            <div style={styles.performanceGrid}>
              <div style={styles.performanceCard}>
                <span>Optimization Score</span>
                <strong>{clamp(safeNumber(latest.score)).toFixed(1)}%</strong>
                <small>Target: {goals.scoreTarget}%</small>
              </div>

              <div style={styles.performanceCard}>
                <span>Assignment Coverage</span>
                <strong>{calculateCoverage(latest).toFixed(1)}%</strong>
                <small>Target: {goals.coverageTarget}%</small>
              </div>

              <div style={styles.performanceCard}>
                <span>Planner Progress</span>
                <strong>{calculatePlannerProgress(latest).toFixed(1)}%</strong>
                <small>Target: {goals.plannerTarget}%</small>
              </div>
            </div>
          </section>

          <section style={styles.section}>
            <h3 style={styles.sectionTitle}>
              Recommended Improvement Actions
            </h3>

            <p style={styles.muted}>
              Recommendations are generated from the latest snapshot
              and your current saved targets.
            </p>

            <div style={styles.filterGrid}>
              <input
                style={styles.searchInput}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search recommendations..."
              />

              <select
                style={styles.select}
                value={priorityFilter}
                onChange={(event) =>
                  setPriorityFilter(event.target.value)
                }
              >
                <option value="All">All priorities</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              <select
                style={styles.select}
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
              >
                <option value="All">All statuses</option>
                <option value="New">New</option>
                <option value="Reviewed">Reviewed</option>
                <option value="Dismissed">Dismissed</option>
              </select>

              <select
                style={styles.select}
                value={metricFilter}
                onChange={(event) =>
                  setMetricFilter(event.target.value)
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
                <option value="Room Distribution">
                  Room Distribution
                </option>
              </select>
            </div>

            <div style={styles.recommendationList}>
              {filteredRecommendations.length === 0 ? (
                <div style={styles.emptyState}>
                  No recommendations match your filters.
                </div>
              ) : (
                filteredRecommendations.map((item) => {
                  const status = reviewStatuses[item.id] ?? "New";

                  return (
                    <article key={item.id} style={styles.recommendationCard}>
                      <div style={styles.recommendationHeader}>
                        <div style={styles.recommendationTitleArea}>
                          <h4 style={styles.recommendationTitle}>
                            {item.title}
                          </h4>
                          <span style={styles.metricLabel}>
                            {item.metric}
                          </span>
                        </div>

                        <div style={styles.badges}>
                          <span
                            style={{
                              ...styles.badge,
                              background:
                                item.priority === "High"
                                  ? "#fee2e2"
                                  : item.priority === "Medium"
                                    ? "#fef3c7"
                                    : "#e5e7eb",
                              color:
                                item.priority === "High"
                                  ? "#991b1b"
                                  : item.priority === "Medium"
                                    ? "#92400e"
                                    : "#374151",
                            }}
                          >
                            {item.priority}
                          </span>

                          <span style={styles.statusBadge}>
                            {status}
                          </span>
                        </div>
                      </div>

                      <p style={styles.description}>
                        {item.description}
                      </p>

                      {item.metric !== "Room Distribution" && (
                        <div style={styles.gapRow}>
                          <span>
                            Current: {item.currentValue.toFixed(1)}%
                          </span>
                          <span>Target: {item.targetValue}%</span>
                          <span>
                            Gap: {item.gap.toFixed(1)} percentage points
                          </span>
                        </div>
                      )}

                      {item.repeatedFailures > 0 && (
                        <p style={styles.warningText}>
                          This target was not achieved in{" "}
                          {item.repeatedFailures} recorded evaluation(s)
                          for the current target value.
                        </p>
                      )}

                      <div style={styles.actionBox}>
                        <strong>Suggested next step</strong>
                        <p>{item.action}</p>
                      </div>

                      <div style={styles.cardActions}>
                        <button
                          type="button"
                          style={styles.smallButton}
                          onClick={() =>
                            updateReviewStatus(item.id, "Reviewed")
                          }
                        >
                          Mark Reviewed
                        </button>

                        <button
                          type="button"
                          style={styles.smallButton}
                          onClick={() =>
                            updateReviewStatus(item.id, "Dismissed")
                          }
                        >
                          Dismiss
                        </button>

                        <button
                          type="button"
                          style={styles.smallButton}
                          onClick={() =>
                            updateReviewStatus(item.id, "New")
                          }
                        >
                          Reset Status
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          <section style={styles.section}>
            <h3 style={styles.sectionTitle}>Recommendation Review Summary</h3>

            <div style={styles.reviewGrid}>
              <div style={styles.reviewCard}>
                <strong>{counts.newCount}</strong>
                <span>New</span>
              </div>

              <div style={styles.reviewCard}>
                <strong>{counts.reviewed}</strong>
                <span>Reviewed</span>
              </div>

              <div style={styles.reviewCard}>
                <strong>{counts.dismissed}</strong>
                <span>Dismissed</span>
              </div>

              <div style={styles.reviewCard}>
                <strong>{counts.low}</strong>
                <span>Low priority</span>
              </div>
            </div>
          </section>
        </>
      )}

      <p style={styles.footerNote}>
        This dashboard uses rule-based recommendations, not machine
        learning. Room distribution warnings are prompts for manual
        inspection, not proof that a room is overcrowded. Check real room
        dimensions, furniture sizes and clearances before changing an
        arrangement. Review statuses are saved separately in browser
        localStorage.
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
    margin: "0 0 8px",
    fontSize: "23px",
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
  message: {
    padding: "11px 14px",
    borderRadius: "7px",
    background: "#f0fdf4",
    color: "#166534",
    fontSize: "13px",
  },
  infoBanner: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px 20px",
    padding: "14px",
    border: "1px solid #bfdbfe",
    borderRadius: "8px",
    background: "#eff6ff",
    color: "#1e40af",
    fontSize: "13px",
  },
  emptyState: {
    padding: "25px",
    textAlign: "center",
    border: "1px dashed #cbd5e1",
    borderRadius: "9px",
    background: "#f9fafb",
    color: "#6b7280",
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
  performanceGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px",
    marginTop: "15px",
  },
  performanceCard: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "15px",
    borderRadius: "8px",
    border: "1px solid #e5e7eb",
    background: "#f9fafb",
    fontSize: "13px",
  },
  filterGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
    gap: "9px",
    marginTop: "15px",
  },
  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
  },
  select: {
    width: "100%",
    padding: "10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    background: "#ffffff",
  },
  recommendationList: {
    display: "flex",
    flexDirection: "column",
    gap: "13px",
    marginTop: "15px",
  },
  recommendationCard: {
    padding: "16px",
    border: "1px solid #e5e7eb",
    borderRadius: "9px",
    background: "#ffffff",
  },
  recommendationHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: "10px",
  },
  recommendationTitleArea: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },
  recommendationTitle: {
    margin: 0,
    fontSize: "16px",
  },
  metricLabel: {
    color: "#6b7280",
    fontSize: "12px",
  },
  badges: {
    display: "flex",
    flexWrap: "wrap",
    gap: "7px",
  },
  badge: {
    padding: "5px 9px",
    borderRadius: "20px",
    fontSize: "11px",
    fontWeight: 700,
  },
  statusBadge: {
    padding: "5px 9px",
    borderRadius: "20px",
    background: "#e0e7ff",
    color: "#3730a3",
    fontSize: "11px",
    fontWeight: 700,
  },
  description: {
    color: "#4b5563",
    fontSize: "13px",
    lineHeight: 1.6,
    margin: "12px 0",
  },
  gapRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px 18px",
    color: "#374151",
    fontSize: "12px",
    fontWeight: 700,
  },
  warningText: {
    color: "#92400e",
    fontSize: "12px",
    lineHeight: 1.5,
  },
  actionBox: {
    padding: "12px",
    marginTop: "13px",
    borderRadius: "7px",
    background: "#f3f4f6",
    fontSize: "13px",
    lineHeight: 1.5,
  },
  cardActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "13px",
  },
  smallButton: {
    padding: "7px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    background: "#ffffff",
    color: "#374151",
    fontSize: "12px",
    cursor: "pointer",
  },
  reviewGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: "12px",
    marginTop: "14px",
  },
  reviewCard: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    padding: "14px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    background: "#f9fafb",
    fontSize: "13px",
  },
  footerNote: {
    color: "#6b7280",
    fontSize: "12px",
    lineHeight: 1.6,
    margin: 0,
  },
};

export default FurnitureRoomAssignmentOptimizationInsights;
