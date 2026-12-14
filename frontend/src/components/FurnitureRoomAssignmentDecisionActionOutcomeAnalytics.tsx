import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

type OutcomeStatus =
  | "Successful"
  | "Partially Successful"
  | "Unsuccessful";

type Priority = "High" | "Medium" | "Low";

interface DecisionAction {
  id: string;
  title: string;
  description?: string;
  priority: Priority;
  status: "Pending" | "In Progress" | "Completed" | "Cancelled";
  dueDate?: string;
  createdAt?: string;
  updatedAt?: string;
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

interface AnalyticsRecord extends ActionOutcome {
  priority: Priority | "Unknown";
  actionStatus: string;
}

const ACTIONS_KEY =
  "interior-ai-room-optimization-decision-actions";

const OUTCOMES_KEY =
  "interior-ai-room-optimization-decision-outcomes";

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
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "16px",
    background: "#f8fafc",
    minWidth: 0,
  },
  cardLabel: {
    fontSize: "12px",
    color: "#64748b",
    marginBottom: "9px",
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
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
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
  button: {
    border: "none",
    borderRadius: "8px",
    padding: "10px 15px",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 600,
    cursor: "pointer",
  },
  secondaryButton: {
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    padding: "10px 15px",
    background: "#ffffff",
    color: "#334155",
    fontWeight: 600,
    cursor: "pointer",
  },
  barRow: {
    display: "grid",
    gridTemplateColumns: "minmax(95px, 130px) 1fr 65px",
    alignItems: "center",
    gap: "10px",
    marginBottom: "14px",
    fontSize: "13px",
  },
  barTrack: {
    height: "12px",
    background: "#e2e8f0",
    borderRadius: "20px",
    overflow: "hidden",
  },
  record: {
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    padding: "14px",
    marginBottom: "10px",
  },
  muted: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
  },
  empty: {
    padding: "22px",
    borderRadius: "10px",
    background: "#f8fafc",
    color: "#64748b",
    textAlign: "center",
    fontSize: "14px",
  },
  badge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: 700,
  },
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readLocalArray(key: string): unknown[] {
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
  return readLocalArray(ACTIONS_KEY).filter((item): item is DecisionAction => {
    if (!isObject(item)) return false;

    return (
      typeof item.id === "string" &&
      typeof item.title === "string" &&
      ["High", "Medium", "Low"].includes(String(item.priority)) &&
      ["Pending", "In Progress", "Completed", "Cancelled"].includes(
        String(item.status)
      )
    );
  });
}

function readOutcomes(): ActionOutcome[] {
  return readLocalArray(OUTCOMES_KEY).filter(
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

function formatDate(value: string): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString();
}

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function getOutcomeColor(outcome: OutcomeStatus): string {
  switch (outcome) {
    case "Successful":
      return "#15803d";
    case "Partially Successful":
      return "#b45309";
    case "Unsuccessful":
      return "#be123c";
  }
}

function getRate(count: number, total: number): number {
  return total > 0 ? (count / total) * 100 : 0;
}

function FurnitureRoomAssignmentDecisionActionOutcomeAnalytics() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const records = useMemo<AnalyticsRecord[]>(() => {
    const actions = readActions();
    const outcomes = readOutcomes();

    const actionMap = new Map(
      actions.map((action) => [action.id, action])
    );

    return outcomes.map((outcome) => {
      const action = actionMap.get(outcome.actionId);

      return {
        ...outcome,
        priority: action?.priority ?? "Unknown",
        actionStatus: action?.status ?? "Action no longer available",
      };
    });
  }, [refreshVersion]);

  const total = records.length;

  const successful = records.filter(
    (record) => record.outcome === "Successful"
  ).length;

  const partial = records.filter(
    (record) => record.outcome === "Partially Successful"
  ).length;

  const unsuccessful = records.filter(
    (record) => record.outcome === "Unsuccessful"
  ).length;

  const successRate = getRate(successful, total);

  const averageImpact =
    total > 0
      ? records.reduce((sum, record) => sum + record.impactScore, 0) /
        total
      : 0;

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records
      .filter((record) => {
        const matchesSearch =
          record.actionTitle.toLowerCase().includes(query) ||
          record.notes.toLowerCase().includes(query);

        const matchesOutcome =
          outcomeFilter === "All" ||
          record.outcome === outcomeFilter;

        const matchesPriority =
          priorityFilter === "All" ||
          record.priority === priorityFilter;

        return matchesSearch && matchesOutcome && matchesPriority;
      })
      .sort((a, b) => {
        const firstDate = new Date(a.updatedAt).getTime();
        const secondDate = new Date(b.updatedAt).getTime();

        return (
          (Number.isFinite(secondDate) ? secondDate : 0) -
          (Number.isFinite(firstDate) ? firstDate : 0)
        );
      });
  }, [records, search, outcomeFilter, priorityFilter]);

  const priorityStats = (["High", "Medium", "Low"] as const).map(
    (priority) => {
      const matching = records.filter(
        (record) => record.priority === priority
      );

      const prioritySuccessful = matching.filter(
        (record) => record.outcome === "Successful"
      ).length;

      return {
        priority,
        total: matching.length,
        successful: prioritySuccessful,
        rate: getRate(prioritySuccessful, matching.length),
      };
    }
  );

  const outcomeStats = [
    {
      label: "Successful",
      count: successful,
      color: "#16a34a",
    },
    {
      label: "Partially Successful",
      count: partial,
      color: "#d97706",
    },
    {
      label: "Unsuccessful",
      count: unsuccessful,
      color: "#e11d48",
    },
  ];

  function exportCsv() {
    if (filteredRecords.length === 0) {
      alert("There are no matching records to export.");
      return;
    }

    const header = [
      "Action Title",
      "Outcome",
      "Impact Score",
      "Priority",
      "Action Status",
      "Notes",
      "Recorded At",
      "Updated At",
    ];

    const rows = filteredRecords.map((record) => [
      record.actionTitle,
      record.outcome,
      record.impactScore,
      record.priority,
      record.actionStatus,
      record.notes,
      record.recordedAt,
      record.updatedAt,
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
    link.download = "interior-ai-action-outcome-analytics.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>
        Decision Action Outcome Analytics
      </h2>

      <p style={styles.description}>
        Analyze the results of your decision actions. Review success
        rates, impact scores, priority performance, and recent outcomes.
      </p>

      <div style={styles.buttonRow}>
        <button
          type="button"
          style={styles.secondaryButton}
          onClick={() => setRefreshVersion((value) => value + 1)}
        >
          Refresh Analytics
        </button>

        <button
          type="button"
          style={styles.button}
          onClick={exportCsv}
        >
          Export Filtered CSV
        </button>
      </div>

      <div style={styles.grid}>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Total Outcomes</div>
          <div style={styles.cardValue}>{total}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Successful</div>
          <div style={styles.cardValue}>{successful}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Partially Successful</div>
          <div style={styles.cardValue}>{partial}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Unsuccessful</div>
          <div style={styles.cardValue}>{unsuccessful}</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Success Rate</div>
          <div style={styles.cardValue}>
            {successRate.toFixed(1)}%
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardLabel}>Average Impact</div>
          <div style={styles.cardValue}>
            {averageImpact.toFixed(1)}/5
          </div>
        </div>
      </div>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Outcome Distribution</h3>

        {total === 0 ? (
          <div style={styles.empty}>
            No outcome data is available yet. Record an outcome in
            the Day 120 tracker first.
          </div>
        ) : (
          outcomeStats.map((item) => {
            const percentage = getRate(item.count, total);

            return (
              <div key={item.label} style={styles.barRow}>
                <span>{item.label}</span>

                <div style={styles.barTrack}>
                  <div
                    style={{
                      height: "100%",
                      width: `${percentage}%`,
                      background: item.color,
                      borderRadius: "20px",
                      transition: "width 0.2s ease",
                    }}
                  />
                </div>

                <strong>{percentage.toFixed(1)}%</strong>
              </div>
            );
          })
        )}
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>
          Success Rate by Action Priority
        </h3>

        <p style={styles.muted}>
          Priority is taken from the matching Day 118 action. If an
          action cannot be found, its priority is shown as Unknown
          in the records below.
        </p>

        {priorityStats.every((item) => item.total === 0) ? (
          <div style={styles.empty}>
            No outcomes can currently be matched to High, Medium,
            or Low priority actions.
          </div>
        ) : (
          priorityStats.map((item) => (
            <div
              key={item.priority}
              style={{
                padding: "12px 0",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginBottom: "8px",
                  fontSize: "14px",
                }}
              >
                <strong>{item.priority} Priority</strong>
                <span>
                  {item.successful}/{item.total} successful
                  {" · "}
                  {item.rate.toFixed(1)}%
                </span>
              </div>

              <div style={styles.barTrack}>
                <div
                  style={{
                    height: "100%",
                    width: `${item.rate}%`,
                    background: "#2563eb",
                    borderRadius: "20px",
                  }}
                />
              </div>
            </div>
          ))
        )}
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Outcome Record Explorer</h3>

        <div style={styles.toolbar}>
          <input
            type="search"
            style={styles.input}
            placeholder="Search action title or notes..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            style={styles.input}
            value={outcomeFilter}
            onChange={(event) => setOutcomeFilter(event.target.value)}
          >
            <option value="All">All outcomes</option>
            <option value="Successful">Successful</option>
            <option value="Partially Successful">
              Partially Successful
            </option>
            <option value="Unsuccessful">Unsuccessful</option>
          </select>

          <select
            style={styles.input}
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="All">All priorities</option>
            <option value="High">High priority</option>
            <option value="Medium">Medium priority</option>
            <option value="Low">Low priority</option>
            <option value="Unknown">Unknown priority</option>
          </select>
        </div>

        <p style={styles.muted}>
          Showing {filteredRecords.length} of {total} outcome records.
        </p>

        {filteredRecords.length === 0 ? (
          <div style={styles.empty}>
            No matching outcome records found.
          </div>
        ) : (
          filteredRecords.map((record) => (
            <article key={record.id} style={styles.record}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <div style={{ flex: 1, minWidth: "180px" }}>
                  <h4 style={{ margin: "0 0 9px", fontSize: "15px" }}>
                    {record.actionTitle}
                  </h4>

                  <span
                    style={{
                      ...styles.badge,
                      color: getOutcomeColor(record.outcome),
                      background: "#f1f5f9",
                    }}
                  >
                    {record.outcome}
                  </span>
                </div>

                <div style={{ fontSize: "13px", fontWeight: 700 }}>
                  Impact: {record.impactScore}/5
                </div>
              </div>

              <p style={styles.muted}>
                Priority: <strong>{record.priority}</strong>
                {" · "}
                Action status: <strong>{record.actionStatus}</strong>
              </p>

              <p style={styles.muted}>
                {record.notes || "No notes recorded."}
              </p>

              <p style={styles.muted}>
                Last updated: {formatDate(record.updatedAt)}
              </p>
            </article>
          ))
        )}
      </section>

      <p style={styles.muted}>
        This dashboard reads Day 120 outcome records and matches them
        with Day 118 actions using actionId. Analytics are calculated
        from the records currently saved in this browser.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentDecisionActionOutcomeAnalytics;