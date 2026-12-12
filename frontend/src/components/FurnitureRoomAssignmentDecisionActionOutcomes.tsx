import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";

interface DecisionAction {
  id: string;
  title: string;
  description: string;
  priority: "High" | "Medium" | "Low";
  status: "Pending" | "In Progress" | "Completed" | "Cancelled";
  dueDate: string;
  createdAt: string;
  updatedAt: string;
}

type OutcomeStatus =
  | "Successful"
  | "Partially Successful"
  | "Unsuccessful";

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

const ACTIONS_KEY = "interior-ai-room-optimization-decision-actions";
const OUTCOMES_KEY =
  "interior-ai-room-optimization-decision-outcomes";

const styles: Record<string, CSSProperties> = {
  container: {
    width: "100%",
    padding: "24px",
    borderRadius: "16px",
    background: "#ffffff",
    color: "#1f2937",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
  },
  heading: {
    fontSize: "24px",
    fontWeight: 700,
    margin: "0 0 8px",
  },
  description: {
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
    margin: "0 0 22px",
  },
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
    gap: "12px",
    marginBottom: "24px",
  },
  summaryCard: {
    padding: "16px",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    background: "#f8fafc",
  },
  summaryLabel: {
    fontSize: "12px",
    color: "#64748b",
    marginBottom: "8px",
  },
  summaryValue: {
    fontSize: "25px",
    fontWeight: 700,
  },
  section: {
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "18px",
    marginBottom: "22px",
  },
  sectionTitle: {
    fontSize: "17px",
    fontWeight: 700,
    margin: "0 0 16px",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    minWidth: 0,
  },
  label: {
    fontSize: "13px",
    fontWeight: 600,
    color: "#475569",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    fontSize: "14px",
    background: "#ffffff",
    color: "#1f2937",
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    minHeight: "90px",
    padding: "10px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    fontSize: "14px",
    resize: "vertical",
    fontFamily: "Arial, sans-serif",
  },
  buttonRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "14px",
  },
  primaryButton: {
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
  dangerButton: {
    border: "1px solid #fecaca",
    borderRadius: "7px",
    padding: "7px 10px",
    background: "#fff1f2",
    color: "#be123c",
    fontSize: "12px",
    cursor: "pointer",
  },
  toolbar: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px",
    marginBottom: "16px",
  },
  record: {
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    padding: "15px",
    marginBottom: "12px",
    background: "#ffffff",
  },
  recordTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: "10px",
  },
  muted: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.5,
  },
  empty: {
    padding: "24px",
    textAlign: "center",
    color: "#64748b",
    background: "#f8fafc",
    borderRadius: "10px",
    fontSize: "14px",
  },
};

function readActions(): DecisionAction[] {
  try {
    const raw = localStorage.getItem(ACTIONS_KEY);

    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is DecisionAction => {
      return (
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        ["Pending", "In Progress", "Completed", "Cancelled"].includes(
          item.status
        )
      );
    });
  } catch {
    return [];
  }
}

function readOutcomes(): ActionOutcome[] {
  try {
    const raw = localStorage.getItem(OUTCOMES_KEY);

    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is ActionOutcome => {
      return (
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.actionId === "string" &&
        typeof item.actionTitle === "string" &&
        ["Successful", "Partially Successful", "Unsuccessful"].includes(
          item.outcome
        ) &&
        typeof item.impactScore === "number" &&
        typeof item.notes === "string"
      );
    });
  } catch {
    return [];
  }
}

function formatDate(value: string): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString();
}

function escapeCsv(value: string | number): string {
  const text = String(value).replace(/"/g, '""');
  return `"${text}"`;
}

function getOutcomeColor(outcome: OutcomeStatus): string {
  if (outcome === "Successful") return "#15803d";
  if (outcome === "Partially Successful") return "#b45309";
  return "#be123c";
}

function FurnitureRoomAssignmentDecisionActionOutcomes() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [outcomes, setOutcomes] = useState<ActionOutcome[]>(readOutcomes);

  const [selectedActionId, setSelectedActionId] = useState("");
  const [outcome, setOutcome] =
    useState<OutcomeStatus>("Successful");
  const [impactScore, setImpactScore] = useState(3);
  const [notes, setNotes] = useState("");

  const [search, setSearch] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("All");

  const actions = useMemo(() => {
    return readActions();
  }, [refreshVersion]);

  useEffect(() => {
    try {
      localStorage.setItem(OUTCOMES_KEY, JSON.stringify(outcomes));
    } catch (error) {
      console.error("Unable to save action outcomes:", error);
    }
  }, [outcomes]);

  const selectedAction = actions.find(
    (action) => action.id === selectedActionId
  );

  const recordedActionIds = useMemo(() => {
    return new Set(outcomes.map((item) => item.actionId));
  }, [outcomes]);

  const availableActions = actions.filter(
    (action) =>
      action.id === selectedActionId ||
      !recordedActionIds.has(action.id)
  );

  const filteredOutcomes = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return outcomes.filter((item) => {
      const matchesSearch =
        item.actionTitle.toLowerCase().includes(normalizedSearch) ||
        item.notes.toLowerCase().includes(normalizedSearch);

      const matchesOutcome =
        outcomeFilter === "All" || item.outcome === outcomeFilter;

      return matchesSearch && matchesOutcome;
    });
  }, [outcomes, search, outcomeFilter]);

  const successfulCount = outcomes.filter(
    (item) => item.outcome === "Successful"
  ).length;

  const partialCount = outcomes.filter(
    (item) => item.outcome === "Partially Successful"
  ).length;

  const unsuccessfulCount = outcomes.filter(
    (item) => item.outcome === "Unsuccessful"
  ).length;

  const averageImpact = outcomes.length
    ? (
        outcomes.reduce((total, item) => total + item.impactScore, 0) /
        outcomes.length
      ).toFixed(1)
    : "0.0";

  function handleActionChange(actionId: string) {
    setSelectedActionId(actionId);

    const existing = outcomes.find(
      (item) => item.actionId === actionId
    );

    if (existing) {
      setOutcome(existing.outcome);
      setImpactScore(existing.impactScore);
      setNotes(existing.notes);
    } else {
      setOutcome("Successful");
      setImpactScore(3);
      setNotes("");
    }
  }

  function saveOutcome() {
    if (!selectedAction) {
      alert("Please select an action first.");
      return;
    }

    const now = new Date().toISOString();

    const existing = outcomes.find(
      (item) => item.actionId === selectedAction.id
    );

    const record: ActionOutcome = {
      id: existing?.id ?? `outcome-${Date.now()}`,
      actionId: selectedAction.id,
      actionTitle: selectedAction.title,
      outcome,
      impactScore,
      notes: notes.trim(),
      recordedAt: existing?.recordedAt ?? now,
      updatedAt: now,
    };

    setOutcomes((current) => {
      const withoutExisting = current.filter(
        (item) => item.actionId !== selectedAction.id
      );

      return [record, ...withoutExisting];
    });

    alert(existing ? "Outcome updated." : "Outcome saved.");
  }

  function editOutcome(record: ActionOutcome) {
    setSelectedActionId(record.actionId);
    setOutcome(record.outcome);
    setImpactScore(record.impactScore);
    setNotes(record.notes);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteOutcome(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this outcome record?"
    );

    if (!confirmed) return;

    setOutcomes((current) =>
      current.filter((item) => item.id !== id)
    );

    if (outcomes.some((item) => item.id === id)) {
      setSelectedActionId("");
      setNotes("");
      setImpactScore(3);
      setOutcome("Successful");
    }
  }

  function exportCsv() {
    if (filteredOutcomes.length === 0) {
      alert("There are no outcome records to export.");
      return;
    }

    const header = [
      "Action Title",
      "Outcome",
      "Impact Score",
      "Notes",
      "Recorded At",
      "Last Updated",
    ];

    const rows = filteredOutcomes.map((item) => [
      item.actionTitle,
      item.outcome,
      item.impactScore,
      item.notes,
      item.recordedAt,
      item.updatedAt,
    ]);

    const csv = [
      header.map(escapeCsv).join(","),
      ...rows.map((row) => row.map(escapeCsv).join(",")),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "interior-ai-action-outcomes.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>
        Decision Action Outcome & Impact Tracker
      </h2>

      <p style={styles.description}>
        Record the results of your furniture room assignment actions.
        Track whether each action worked and how much impact it had.
      </p>

      <div style={styles.summaryGrid}>
        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Recorded Outcomes</div>
          <div style={styles.summaryValue}>{outcomes.length}</div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Successful</div>
          <div style={styles.summaryValue}>{successfulCount}</div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Partially Successful</div>
          <div style={styles.summaryValue}>{partialCount}</div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Unsuccessful</div>
          <div style={styles.summaryValue}>{unsuccessfulCount}</div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Average Impact</div>
          <div style={styles.summaryValue}>
            {averageImpact}/5
          </div>
        </div>
      </div>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>
          Record or Update an Action Outcome
        </h3>

        {actions.length === 0 ? (
          <div style={styles.empty}>
            No actions were found. First create an action in your
            Day 118 Decision Action Tracker, then click Refresh Actions.
          </div>
        ) : (
          <>
            <div style={styles.field}>
              <label style={styles.label} htmlFor="outcome-action">
                Select an action
              </label>

              <select
                id="outcome-action"
                style={styles.input}
                value={selectedActionId}
                onChange={(event) =>
                  handleActionChange(event.target.value)
                }
              >
                <option value="">Choose an action</option>

                {availableActions.map((action) => (
                  <option key={action.id} value={action.id}>
                    {action.title} — {action.status}
                  </option>
                ))}
              </select>
            </div>

            {selectedAction && (
              <p style={{ ...styles.muted, marginTop: "10px" }}>
                Action priority: <strong>{selectedAction.priority}</strong>
                {" · "}
                Current status: <strong>{selectedAction.status}</strong>
              </p>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "14px",
                marginTop: "16px",
              }}
            >
              <div style={styles.field}>
                <label style={styles.label} htmlFor="outcome-status">
                  Outcome
                </label>

                <select
                  id="outcome-status"
                  style={styles.input}
                  value={outcome}
                  onChange={(event) =>
                    setOutcome(event.target.value as OutcomeStatus)
                  }
                >
                  <option value="Successful">Successful</option>
                  <option value="Partially Successful">
                    Partially Successful
                  </option>
                  <option value="Unsuccessful">Unsuccessful</option>
                </select>
              </div>

              <div style={styles.field}>
                <label style={styles.label} htmlFor="impact-score">
                  Impact score (1–5)
                </label>

                <select
                  id="impact-score"
                  style={styles.input}
                  value={impactScore}
                  onChange={(event) =>
                    setImpactScore(Number(event.target.value))
                  }
                >
                  <option value={1}>1 - Very low</option>
                  <option value={2}>2 - Low</option>
                  <option value={3}>3 - Moderate</option>
                  <option value={4}>4 - High</option>
                  <option value={5}>5 - Very high</option>
                </select>
              </div>
            </div>

            <div style={{ ...styles.field, marginTop: "14px" }}>
              <label style={styles.label} htmlFor="outcome-notes">
                Outcome notes
              </label>

              <textarea
                id="outcome-notes"
                style={styles.textarea}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Describe what happened, what improved, or what needs further attention..."
              />
            </div>

            <div style={styles.buttonRow}>
              <button
                type="button"
                style={styles.primaryButton}
                onClick={saveOutcome}
                disabled={!selectedAction}
              >
                Save Outcome
              </button>

              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => {
                  setSelectedActionId("");
                  setOutcome("Successful");
                  setImpactScore(3);
                  setNotes("");
                }}
              >
                Clear Form
              </button>

              <button
                type="button"
                style={styles.secondaryButton}
                onClick={() => setRefreshVersion((value) => value + 1)}
              >
                Refresh Actions
              </button>
            </div>
          </>
        )}
      </section>

      <section>
        <h3 style={styles.sectionTitle}>Saved Outcome Records</h3>

        <div style={styles.toolbar}>
          <input
            style={styles.input}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search action title or notes..."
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
        </div>

        <div style={styles.buttonRow}>
          <button
            type="button"
            style={styles.secondaryButton}
            onClick={exportCsv}
          >
            Export CSV
          </button>
        </div>

        <div style={{ marginTop: "16px" }}>
          {filteredOutcomes.length === 0 ? (
            <div style={styles.empty}>
              No matching outcome records found.
            </div>
          ) : (
            filteredOutcomes.map((record) => (
              <article key={record.id} style={styles.record}>
                <div style={styles.recordTop}>
                  <div style={{ flex: 1, minWidth: "180px" }}>
                    <h4 style={{ margin: "0 0 8px", fontSize: "16px" }}>
                      {record.actionTitle}
                    </h4>

                    <div
                      style={{
                        color: getOutcomeColor(record.outcome),
                        fontWeight: 700,
                        fontSize: "13px",
                      }}
                    >
                      {record.outcome}
                    </div>
                  </div>

                  <div style={{ fontSize: "14px", fontWeight: 700 }}>
                    Impact: {record.impactScore}/5
                  </div>
                </div>

                <p style={styles.muted}>
                  {record.notes || "No notes added."}
                </p>

                <p style={styles.muted}>
                  Recorded: {formatDate(record.recordedAt)}
                  {" · "}
                  Updated: {formatDate(record.updatedAt)}
                </p>

                <div style={styles.buttonRow}>
                  <button
                    type="button"
                    style={styles.secondaryButton}
                    onClick={() => editOutcome(record)}
                  >
                    Edit Outcome
                  </button>

                  <button
                    type="button"
                    style={styles.dangerButton}
                    onClick={() => deleteOutcome(record.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <p style={{ ...styles.muted, marginTop: "18px" }}>
        Outcome records are stored in this browser using localStorage.
        They are separate from your original decision action records.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentDecisionActionOutcomes;