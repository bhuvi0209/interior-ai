
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

type OutcomeStatus =
  | "Successful"
  | "Partially Successful"
  | "Unsuccessful";

type Priority = "High" | "Medium" | "Low" | "Unknown";

type ReviewStatus = "New" | "Reviewed" | "Dismissed";

interface DecisionAction {
  id: string;
  title: string;
  priority: "High" | "Medium" | "Low";
  status: "Pending" | "In Progress" | "Completed" | "Cancelled";
}

interface ActionOutcome {
  id: string;
  actionId: string;
  actionTitle: string;
  outcome: OutcomeStatus;
  impactScore: number;
  notes: string;
  recordedAt: string;
  updatedAt: string;
}

interface Insight {
  id: string;
  title: string;
  description: string;
  recommendation: string;
  priority: "High" | "Medium" | "Low";
  category: string;
  relatedCount: number;
  createdAt: string;
}

interface InsightReview {
  [insightId: string]: ReviewStatus;
}

const ACTIONS_KEY =
  "interior-ai-room-optimization-decision-actions";

const OUTCOMES_KEY =
  "interior-ai-room-optimization-decision-outcomes";

const REVIEWS_KEY =
  "interior-ai-room-optimization-outcome-insights-reviews";

const styles: Record<string, CSSProperties> = {
  container: {
    width: "100%",
    boxSizing: "border-box",
    padding: "24px",
    borderRadius: "16px",
    background: "#ffffff",
    color: "#1e293b",
    fontFamily: "Arial, sans-serif",
  },
  heading: {
    margin: "0 0 8px",
    fontSize: "24px",
    fontWeight: 700,
  },
  description: {
    margin: "0 0 22px",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
    gap: "12px",
    marginBottom: "22px",
  },
  card: {
    padding: "16px",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    background: "#f8fafc",
    minWidth: 0,
  },
  cardLabel: {
    color: "#64748b",
    fontSize: "12px",
    marginBottom: "8px",
  },
  cardValue: {
    fontSize: "25px",
    fontWeight: 700,
    overflowWrap: "anywhere",
  },
  section: {
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "18px",
    marginBottom: "20px",
    minWidth: 0,
  },
  sectionTitle: {
    fontSize: "17px",
    fontWeight: 700,
    margin: "0 0 16px",
  },
  toolbar: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px",
    marginBottom: "14px",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#1e293b",
    fontSize: "14px",
  },
  buttonRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginBottom: "16px",
  },
  primaryButton: {
    border: "none",
    borderRadius: "8px",
    padding: "9px 13px",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 600,
    cursor: "pointer",
  },
  secondaryButton: {
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    padding: "9px 13px",
    background: "#ffffff",
    color: "#334155",
    fontWeight: 600,
    cursor: "pointer",
  },
  insight: {
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    padding: "16px",
    marginBottom: "12px",
    background: "#ffffff",
  },
  badge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: 700,
  },
  muted: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
  },
  empty: {
    padding: "24px",
    borderRadius: "10px",
    background: "#f8fafc",
    color: "#64748b",
    textAlign: "center",
    fontSize: "14px",
  },
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readArray(key: string): unknown[] {
  try {
    const raw = localStorage.getItem(key);

    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readActions(): DecisionAction[] {
  return readArray(ACTIONS_KEY).filter(
    (item): item is DecisionAction => {
      if (!isObject(item)) return false;

      return (
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        ["High", "Medium", "Low"].includes(String(item.priority)) &&
        ["Pending", "In Progress", "Completed", "Cancelled"].includes(
          String(item.status)
        )
      );
    }
  );
}

function readOutcomes(): ActionOutcome[] {
  return readArray(OUTCOMES_KEY).filter(
    (item): item is ActionOutcome => {
      if (!isObject(item)) return false;

      return (
        typeof item.id === "string" &&
        typeof item.actionId === "string" &&
        typeof item.actionTitle === "string" &&
        [
          "Successful",
          "Partially Successful",
          "Unsuccessful",
        ].includes(String(item.outcome)) &&
        typeof item.impactScore === "number" &&
        Number.isFinite(item.impactScore) &&
        typeof item.notes === "string" &&
        typeof item.recordedAt === "string" &&
        typeof item.updatedAt === "string"
      );
    }
  );
}

function readReviews(): InsightReview {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);

    if (!raw) return {};

    const parsed: unknown = JSON.parse(raw);

    if (!isObject(parsed)) return {};

    const validReviews: InsightReview = {};

    Object.entries(parsed).forEach(([id, status]) => {
      if (
        status === "New" ||
        status === "Reviewed" ||
        status === "Dismissed"
      ) {
        validReviews[id] = status;
      }
    });

    return validReviews;
  } catch {
    return {};
  }
}

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function priorityColor(priority: string): string {
  if (priority === "High") return "#be123c";
  if (priority === "Medium") return "#b45309";
  return "#15803d";
}

function buildInsights(
  outcomes: ActionOutcome[],
  actions: DecisionAction[]
): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();

  const actionMap = new Map(
    actions.map((action) => [action.id, action])
  );

  const unsuccessful = outcomes.filter(
    (item) => item.outcome === "Unsuccessful"
  );

  const partial = outcomes.filter(
    (item) => item.outcome === "Partially Successful"
  );

  const lowImpact = outcomes.filter(
    (item) => item.impactScore <= 2
  );

  const highImpact = outcomes.filter(
    (item) => item.impactScore >= 4
  );

  if (outcomes.length === 0) {
    insights.push({
      id: "no-outcomes",
      title: "No outcome records available",
      description:
        "There are currently no saved action outcome records to analyze.",
      recommendation:
        "Record the results of completed decision actions in the Day 120 Outcome Tracker. The dashboard can generate more useful insights once results are available.",
      priority: "Medium",
      category: "Data Collection",
      relatedCount: 0,
      createdAt: now,
    });

    return insights;
  }

  if (unsuccessful.length >= 2) {
    insights.push({
      id: "repeated-unsuccessful",
      title: "Multiple unsuccessful action outcomes",
      description:
        `${unsuccessful.length} recorded actions were marked unsuccessful.`,
      recommendation:
        "Review the reasons recorded in the outcome notes. Check whether the original action was practical, whether room constraints were considered, and whether the action needs to be redesigned.",
      priority: unsuccessful.length >= 4 ? "High" : "Medium",
      category: "Outcome Quality",
      relatedCount: unsuccessful.length,
      createdAt: now,
    });
  }

  if (lowImpact.length > 0) {
    insights.push({
      id: "low-impact-outcomes",
      title: "Low-impact actions need review",
      description:
        `${lowImpact.length} outcomes have an impact score of 1 or 2 out of 5.`,
      recommendation:
        "Review these actions and identify why they produced limited impact. Consider clearer objectives, better prioritization, and measurable expected results.",
      priority: lowImpact.length >= 3 ? "High" : "Medium",
      category: "Impact Improvement",
      relatedCount: lowImpact.length,
      createdAt: now,
    });
  }

  if (partial.length >= 2) {
    insights.push({
      id: "repeated-partial-outcomes",
      title: "Several actions were only partially successful",
      description:
        `${partial.length} actions did not achieve their full intended result.`,
      recommendation:
        "Review the notes for incomplete results. Identify remaining work and consider breaking complex actions into smaller, measurable steps.",
      priority: partial.length >= 4 ? "High" : "Medium",
      category: "Execution Improvement",
      relatedCount: partial.length,
      createdAt: now,
    });
  }

  const priorityGroups: Priority[] = ["High", "Medium", "Low"];

  priorityGroups.forEach((priority) => {
    const matching = outcomes.filter((item) => {
      return actionMap.get(item.actionId)?.priority === priority;
    });

    if (matching.length < 2) return;

    const failed = matching.filter(
      (item) => item.outcome === "Unsuccessful"
    ).length;

    const failureRate = (failed / matching.length) * 100;

    if (failureRate >= 50 && failed > 0) {
      insights.push({
        id: `priority-failure-${priority.toLowerCase()}`,
        title: `${priority} priority actions need attention`,
        description:
          `${failed} of ${matching.length} ${priority.toLowerCase()} priority actions were unsuccessful (${failureRate.toFixed(0)}%).`,
        recommendation:
          "Review whether these actions have realistic timelines, adequate resources, and clear implementation steps. Reassess their priority and execution approach before creating similar actions.",
        priority: priority === "High" ? "High" : "Medium",
        category: "Priority Performance",
        relatedCount: matching.length,
        createdAt: now,
      });
    }
  });

  if (highImpact.length >= 2) {
    insights.push({
      id: "high-impact-practices",
      title: "High-impact actions identified",
      description:
        `${highImpact.length} actions received impact scores of 4 or 5.`,
      recommendation:
        "Review these successful or high-impact actions to identify practices that could be repeated in similar room planning and furniture assignment tasks.",
      priority: "Low",
      category: "Positive Performance",
      relatedCount: highImpact.length,
      createdAt: now,
    });
  }

  const successful = outcomes.filter(
    (item) => item.outcome === "Successful"
  );

  if (successful.length > 0 && unsuccessful.length === 0) {
    insights.push({
      id: "positive-outcome-pattern",
      title: "All recorded outcomes are successful or partially successful",
      description:
        "No unsuccessful outcomes have been recorded in the current dataset.",
      recommendation:
        "Continue recording outcomes and impact scores. Review successful actions to understand which methods are working well.",
      priority: "Low",
      category: "Positive Performance",
      relatedCount: successful.length + partial.length,
      createdAt: now,
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: "monitor-outcomes",
      title: "Continue monitoring action outcomes",
      description:
        "The current outcome data does not meet the dashboard's thresholds for specific recommendations.",
      recommendation:
        "Continue recording action results and impact scores. More records may reveal patterns that need attention.",
      priority: "Low",
      category: "Monitoring",
      relatedCount: outcomes.length,
      createdAt: now,
    });
  }

  return insights;
}

function FurnitureRoomAssignmentDecisionActionOutcomeInsights() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [reviews, setReviews] = useState<InsightReview>(readReviews);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const outcomes = useMemo(() => {
    return readOutcomes();
  }, [refreshVersion]);

  const actions = useMemo(() => {
    return readActions();
  }, [refreshVersion]);

  const insights = useMemo(() => {
    return buildInsights(outcomes, actions);
  }, [outcomes, actions]);

  const filteredInsights = useMemo(() => {
    const query = search.trim().toLowerCase();

    return insights.filter((item) => {
      const reviewStatus = reviews[item.id] ?? "New";

      const matchesSearch =
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.recommendation.toLowerCase().includes(query);

      const matchesPriority =
        priorityFilter === "All" ||
        item.priority === priorityFilter;

      const matchesStatus =
        statusFilter === "All" ||
        reviewStatus === statusFilter;

      return matchesSearch && matchesPriority && matchesStatus;
    });
  }, [insights, reviews, search, priorityFilter, statusFilter]);

  const successfulCount = outcomes.filter(
    (item) => item.outcome === "Successful"
  ).length;

  const unsuccessfulCount = outcomes.filter(
    (item) => item.outcome === "Unsuccessful"
  ).length;

  const averageImpact = outcomes.length
    ? outcomes.reduce((sum, item) => sum + item.impactScore, 0) /
      outcomes.length
    : 0;

  const newCount = insights.filter(
    (item) => (reviews[item.id] ?? "New") === "New"
  ).length;

  const reviewedCount = insights.filter(
    (item) => reviews[item.id] === "Reviewed"
  ).length;

  const dismissedCount = insights.filter(
    (item) => reviews[item.id] === "Dismissed"
  ).length;

  function updateReview(id: string, status: ReviewStatus) {
    setReviews((current) => {
      const updated = {
        ...current,
        [id]: status,
      };

      try {
        localStorage.setItem(REVIEWS_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error("Unable to save insight review:", error);
      }

      return updated;
    });
  }

  function exportCsv() {
    if (filteredInsights.length === 0) {
      alert("There are no matching insights to export.");
      return;
    }

    const header = [
      "Title",
      "Category",
      "Priority",
      "Review Status",
      "Description",
      "Recommendation",
      "Related Records",
    ];

    const rows = filteredInsights.map((item) => [
      item.title,
      item.category,
      item.priority,
      reviews[item.id] ?? "New",
      item.description,
      item.recommendation,
      item.relatedCount,
    ]);

    const csv = [
      header.map(csvCell).join(","),
      ...rows.map((row) => row.map(csvCell).join(",")),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "interior-ai-outcome-insights.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>
        Decision Action Outcome Insights
      </h2>

      <p style={styles.description}>
        Discover outcome patterns, identify low-impact actions,
        and review practical recommendations for improving
        furniture room assignment decisions.
      </p>

      <div style={styles.buttonRow}>
        <button
          type="button"
          style={styles.secondaryButton}
          onClick={() => setRefreshVersion((value) => value + 1)}
        >
          Refresh Insights
        </button>

        <button
          type="button"
          style={styles.primaryButton}
          onClick={exportCsv}
        >
          Export CSV
        </button>
      </div>

      <div style={styles.grid}>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Outcome Records</div>
          <div style={styles.cardValue}>{outcomes.length}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Successful</div>
          <div style={styles.cardValue}>{successfulCount}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Unsuccessful</div>
          <div style={styles.cardValue}>{unsuccessfulCount}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Average Impact</div>
          <div style={styles.cardValue}>
            {averageImpact.toFixed(1)}/5
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>New Insights</div>
          <div style={styles.cardValue}>{newCount}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Reviewed</div>
          <div style={styles.cardValue}>{reviewedCount}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Dismissed</div>
          <div style={styles.cardValue}>{dismissedCount}</div>
        </div>
      </div>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>
          Search and Filter Insights
        </h3>

        <div style={styles.toolbar}>
          <input
            type="search"
            style={styles.input}
            placeholder="Search insights or recommendations..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            style={styles.input}
            value={priorityFilter}
            onChange={(event) =>
              setPriorityFilter(event.target.value)
            }
          >
            <option value="All">All priorities</option>
            <option value="High">High priority</option>
            <option value="Medium">Medium priority</option>
            <option value="Low">Low priority</option>
          </select>

          <select
            style={styles.input}
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
          >
            <option value="All">All review statuses</option>
            <option value="New">New</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Dismissed">Dismissed</option>
          </select>
        </div>

        <p style={styles.muted}>
          Showing {filteredInsights.length} of {insights.length} insights.
        </p>
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>
          Generated Insights and Recommendations
        </h3>

        {filteredInsights.length === 0 ? (
          <div style={styles.empty}>
            No insights match your selected filters.
          </div>
        ) : (
          filteredInsights.map((item) => {
            const reviewStatus = reviews[item.id] ?? "New";

            return (
              <article key={item.id} style={styles.insight}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >
                  <div style={{ flex: 1, minWidth: "180px" }}>
                    <h4
                      style={{
                        margin: "0 0 10px",
                        fontSize: "16px",
                      }}
                    >
                      {item.title}
                    </h4>

                    <span
                      style={{
                        ...styles.badge,
                        background: "#f1f5f9",
                        color: priorityColor(item.priority),
                      }}
                    >
                      {item.priority} Priority
                    </span>

                    <span
                      style={{
                        ...styles.badge,
                        marginLeft: "7px",
                        background: "#eff6ff",
                        color: "#1d4ed8",
                      }}
                    >
                      {item.category}
                    </span>
                  </div>

                  <span
                    style={{
                      ...styles.badge,
                      background:
                        reviewStatus === "Reviewed"
                          ? "#dcfce7"
                          : reviewStatus === "Dismissed"
                            ? "#f1f5f9"
                            : "#fef3c7",
                      color:
                        reviewStatus === "Reviewed"
                          ? "#166534"
                          : reviewStatus === "Dismissed"
                            ? "#475569"
                            : "#92400e",
                    }}
                  >
                    {reviewStatus}
                  </span>
                </div>

                <p style={styles.muted}>
                  {item.description}
                </p>

                <div
                  style={{
                    marginTop: "12px",
                    padding: "12px",
                    background: "#f8fafc",
                    borderRadius: "8px",
                  }}
                >
                  <strong style={{ fontSize: "13px" }}>
                    Recommended action
                  </strong>

                  <p style={{ ...styles.muted, marginBottom: 0 }}>
                    {item.recommendation}
                  </p>
                </div>

                <p style={styles.muted}>
                  Related outcome records: {item.relatedCount}
                </p>

                <div style={styles.buttonRow}>
                  <button
                    type="button"
                    style={styles.primaryButton}
                    onClick={() => updateReview(item.id, "Reviewed")}
                  >
                    Mark Reviewed
                  </button>

                  <button
                    type="button"
                    style={styles.secondaryButton}
                    onClick={() => updateReview(item.id, "Dismissed")}
                  >
                    Dismiss
                  </button>

                  <button
                    type="button"
                    style={styles.secondaryButton}
                    onClick={() => updateReview(item.id, "New")}
                  >
                    Mark New
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      <p style={styles.muted}>
        Insights are generated from Day 120 outcome records and
        matching Day 118 action priorities. Review statuses are
        stored separately in localStorage. Recommendations are
        rule-based suggestions and do not automatically modify
        furniture assignments or decision actions.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentDecisionActionOutcomeInsights;
