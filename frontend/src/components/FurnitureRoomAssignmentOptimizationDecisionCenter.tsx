
import { useEffect, useMemo, useState } from "react";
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

interface Props {
  furniture: FurnitureItem[];
}

const HISTORY_KEY = "interior-ai-room-optimization-history";
const GOALS_KEY = "interior-ai-room-optimization-goals";
const DECISIONS_KEY =
  "interior-ai-room-optimization-decisions";

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: "12px",
  padding: "18px",
  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
};

const inputStyle: CSSProperties = {
  width: "100%",
  padding: "10px",
  border: "1px solid #d1d5db",
  borderRadius: "7px",
  boxSizing: "border-box",
};

const primaryButton: CSSProperties = {
  padding: "10px 15px",
  border: "none",
  borderRadius: "7px",
  background: "#2563eb",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

const secondaryButton: CSSProperties = {
  padding: "9px 13px",
  border: "1px solid #d1d5db",
  borderRadius: "7px",
  background: "#ffffff",
  color: "#374151",
  cursor: "pointer",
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

function readDecisions(): Decision[] {
  return readArray<Decision>(DECISIONS_KEY).filter(
    (item) =>
      item &&
      typeof item.id === "string" &&
      typeof item.title === "string" &&
      typeof item.createdAt === "string"
  );
}

function getCoverage(snapshot: OptimizationSnapshot): number {
  if (snapshot.totalFurniture <= 0) return 0;

  return Math.min(
    100,
    Math.max(
      0,
      (snapshot.assignedFurniture / snapshot.totalFurniture) * 100
    )
  );
}

function getPlannerProgress(snapshot: OptimizationSnapshot): number {
  if (snapshot.totalActions <= 0) return 100;

  return Math.min(
    100,
    Math.max(
      0,
      ((snapshot.completedActions +
        snapshot.reviewedActions * 0.5) /
        snapshot.totalActions) *
        100
    )
  );
}

function formatDate(value: string): string {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unknown date"
    : date.toLocaleString();
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function priorityColor(priority: Priority): string {
  if (priority === "High") return "#dc2626";
  if (priority === "Medium") return "#d97706";
  return "#15803d";
}

function statusColor(status: DecisionStatus): string {
  if (status === "Completed") return "#15803d";
  if (status === "In Progress") return "#2563eb";
  if (status === "Rejected") return "#dc2626";
  return "#d97706";
}

function createDecision(
  title: string,
  description: string,
  category: string,
  priority: Priority
): Decision {
  const now = new Date().toISOString();

  return {
    id: makeId(),
    title,
    description,
    category,
    priority,
    status: "Pending",
    notes: "",
    createdAt: now,
    updatedAt: now,
  };
}

function FurnitureRoomAssignmentOptimizationDecisionCenter({}: Props) {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [decisions, setDecisions] = useState<Decision[]>(readDecisions);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showCompleted, setShowCompleted] = useState(true);

  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("Medium");

  const [editingNotes, setEditingNotes] = useState<
    Record<string, string>
  >({});

  const [notice, setNotice] = useState("");

  const data = useMemo(() => {
    const history = readArray<OptimizationSnapshot>(HISTORY_KEY)
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.createdAt === "string" &&
          typeof item.score === "number" &&
          typeof item.totalFurniture === "number" &&
          typeof item.assignedFurniture === "number"
      )
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() -
          new Date(b.createdAt).getTime()
      );

    return {
      history,
      goals: readGoals(),
    };
  }, [refreshVersion]);

  // Persist only the decision records. The initial state is read
  // directly from localStorage to avoid replacing saved records
  // with an empty array during initial rendering.
  useEffect(() => {
    try {
      localStorage.setItem(DECISIONS_KEY, JSON.stringify(decisions));
    } catch {
      setNotice("Could not save decisions. Check browser storage.");
    }
  }, [decisions]);

  const latest = data.history[data.history.length - 1];

  const previous =
    data.history.length > 1
      ? data.history[data.history.length - 2]
      : undefined;

  const latestCoverage = latest ? getCoverage(latest) : 0;
  const latestPlanner = latest ? getPlannerProgress(latest) : 0;

  const goalChecks = latest
    ? [
        {
          name: "Optimization Score",
          value: latest.score,
          target: data.goals.scoreTarget,
        },
        {
          name: "Assignment Coverage",
          value: latestCoverage,
          target: data.goals.coverageTarget,
        },
        {
          name: "Planner Progress",
          value: latestPlanner,
          target: data.goals.plannerTarget,
        },
      ]
    : [];

  const filteredDecisions = useMemo(() => {
    let result = [...decisions];

    if (search.trim()) {
      const term = search.toLowerCase();

      result = result.filter(
        (item) =>
          item.title.toLowerCase().includes(term) ||
          item.description.toLowerCase().includes(term) ||
          item.category.toLowerCase().includes(term) ||
          item.notes.toLowerCase().includes(term)
      );
    }

    if (priorityFilter !== "All") {
      result = result.filter(
        (item) => item.priority === priorityFilter
      );
    }

    if (statusFilter !== "All") {
      result = result.filter(
        (item) => item.status === statusFilter
      );
    }

    if (!showCompleted) {
      result = result.filter(
        (item) =>
          item.status !== "Completed" &&
          item.status !== "Rejected"
      );
    }

    return result.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );
  }, [
    decisions,
    search,
    priorityFilter,
    statusFilter,
    showCompleted,
  ]);

  const counts = {
    total: decisions.length,
    pending: decisions.filter((d) => d.status === "Pending").length,
    inProgress: decisions.filter((d) => d.status === "In Progress").length,
    completed: decisions.filter((d) => d.status === "Completed").length,
    rejected: decisions.filter((d) => d.status === "Rejected").length,
    high: decisions.filter(
      (d) => d.priority === "High" && d.status !== "Completed"
    ).length,
  };

  const updateDecision = (
    id: string,
    changes: Partial<Decision>
  ) => {
    setDecisions((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              ...changes,
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );
  };

  const generateSuggestions = () => {
    if (!latest) {
      setNotice("Save an optimization snapshot before generating decisions.");
      return;
    }

    const suggestions: Decision[] = [];

    if (latest.score < data.goals.scoreTarget) {
      const gap = data.goals.scoreTarget - latest.score;

      suggestions.push(
        createDecision(
          "Improve overall optimization score",
          `The latest score is ${latest.score.toFixed(
            1
          )}%. The current target is ${data.goals.scoreTarget}%. Review room distribution, assignment quality and outstanding planner actions. Gap: ${gap.toFixed(
            1
          )} points.`,
          "Optimization Score",
          gap >= 20 ? "High" : gap >= 8 ? "Medium" : "Low"
        )
      );
    }

    if (latestCoverage < data.goals.coverageTarget) {
      const unassigned = Math.max(
        0,
        latest.totalFurniture - latest.assignedFurniture
      );

      const gap = data.goals.coverageTarget - latestCoverage;

      suggestions.push(
        createDecision(
          "Review unassigned furniture",
          `${unassigned} furniture item(s) are currently unassigned in the latest snapshot. Assignment coverage is ${latestCoverage.toFixed(
            1
          )}%, against a target of ${data.goals.coverageTarget}%. Review suitable room assignments.`,
          "Assignment Coverage",
          unassigned >= 5 ? "High" : gap >= 8 ? "Medium" : "Low"
        )
      );
    }

    if (latestPlanner < data.goals.plannerTarget) {
      const gap = data.goals.plannerTarget - latestPlanner;

      suggestions.push(
        createDecision(
          "Complete outstanding planner actions",
          `Planner progress is ${latestPlanner.toFixed(
            1
          )}%, against a target of ${data.goals.plannerTarget}%. There are ${latest.pendingActions} pending action(s). Review and complete appropriate tasks.`,
          "Planner Progress",
          latest.pendingActions >= 5 || gap >= 20
            ? "High"
            : gap >= 8
              ? "Medium"
              : "Low"
        )
      );
    }

    if (previous) {
      if (latest.score < previous.score) {
        suggestions.push(
          createDecision(
            "Investigate optimization score decrease",
            `The score decreased from ${previous.score.toFixed(
              1
            )}% to ${latest.score.toFixed(
              1
            )}%. Review changes made between these two snapshots.`,
            "Performance Review",
            previous.score - latest.score >= 10 ? "High" : "Medium"
          )
        );
      }

      if (latest.unassignedFurniture > previous.unassignedFurniture) {
        suggestions.push(
          createDecision(
            "Investigate increase in unassigned furniture",
            `Unassigned furniture increased from ${previous.unassignedFurniture} to ${latest.unassignedFurniture}. Check recent assignment changes.`,
            "Assignment Review",
            "Medium"
          )
        );
      }

      if (latest.pendingActions > previous.pendingActions) {
        suggestions.push(
          createDecision(
            "Review growing planner backlog",
            `Pending planner actions increased from ${previous.pendingActions} to ${latest.pendingActions}. Review the outstanding tasks.`,
            "Planner Review",
            "Medium"
          )
        );
      }
    }

    if (suggestions.length === 0) {
      suggestions.push(
        createDecision(
          "Maintain current optimization performance",
          "All three recorded optimization metrics meet their configured targets. Continue monitoring new snapshots and review room assignments when project requirements change.",
          "Maintenance",
          "Low"
        )
      );
    }

    // Avoid adding an identical generated suggestion repeatedly.
    const existingKeys = new Set(
      decisions.map(
        (item) => `${item.title.toLowerCase()}|${item.category}`
      )
    );

    const uniqueSuggestions = suggestions.filter(
      (item) =>
        !existingKeys.has(
          `${item.title.toLowerCase()}|${item.category}`
        )
    );

    if (uniqueSuggestions.length === 0) {
      setNotice(
        "No new decisions generated. Matching suggestions already exist."
      );
      return;
    }

    setDecisions((current) => [...uniqueSuggestions, ...current]);
    setNotice(`${uniqueSuggestions.length} new decision(s) generated.`);
  };

  const addManualDecision = () => {
    if (!newTitle.trim()) {
      setNotice("Enter a decision title first.");
      return;
    }

    const decision = createDecision(
      newTitle.trim(),
      newDescription.trim() || "Manually created optimization decision.",
      "Manual Decision",
      newPriority
    );

    setDecisions((current) => [decision, ...current]);
    setNewTitle("");
    setNewDescription("");
    setNewPriority("Medium");
    setNotice("Decision added successfully.");
  };

  const exportCSV = () => {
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

    const rows = filteredDecisions.map((item) => [
      item.title,
      item.description,
      item.category,
      item.priority,
      item.status,
      item.notes,
      item.createdAt,
      item.updatedAt,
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
    link.download = "optimization-decisions.csv";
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
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "25px" }}>
            Furniture Room Assignment Optimization Decision Center
          </h2>
          <p style={{ color: "#64748b", marginBottom: 0 }}>
            Convert optimization results into trackable improvement decisions.
          </p>
        </div>

        <button
          style={primaryButton}
          onClick={() => {
            setRefreshVersion((value) => value + 1);
            setNotice("Optimization data refreshed.");
          }}
        >
          Refresh Data
        </button>
      </div>

      {notice && (
        <div
          role="status"
          style={{
            padding: "12px",
            background: "#eff6ff",
            borderRadius: "8px",
            color: "#1d4ed8",
          }}
        >
          {notice}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "13px",
        }}
      >
        {[
          { label: "Total Decisions", value: counts.total },
          { label: "Pending", value: counts.pending },
          { label: "In Progress", value: counts.inProgress },
          { label: "Completed", value: counts.completed },
          { label: "Rejected", value: counts.rejected },
          { label: "Open High Priority", value: counts.high },
        ].map((item) => (
          <div key={item.label} style={cardStyle}>
            <div style={{ color: "#64748b", fontSize: "13px" }}>
              {item.label}
            </div>
            <div style={{ fontSize: "28px", fontWeight: 700, marginTop: 8 }}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      <div style={cardStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h3 style={{ marginTop: 0 }}>Latest Optimization Overview</h3>
            {latest ? (
              <p style={{ color: "#64748b", marginBottom: 0 }}>
                {latest.title} · {formatDate(latest.createdAt)}
              </p>
            ) : (
              <p style={{ color: "#64748b" }}>
                No saved optimization snapshot found.
              </p>
            )}
          </div>

          <button
            style={primaryButton}
            onClick={generateSuggestions}
            disabled={!latest}
          >
            Generate Decisions
          </button>
        </div>

        {latest && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "14px",
              marginTop: "18px",
            }}
          >
            {[
              {
                title: "Optimization Score",
                value: `${latest.score.toFixed(1)}%`,
              },
              {
                title: "Assignment Coverage",
                value: `${latestCoverage.toFixed(1)}%`,
              },
              {
                title: "Planner Progress",
                value: `${latestPlanner.toFixed(1)}%`,
              },
              {
                title: "Unassigned Furniture",
                value: latest.unassignedFurniture,
              },
            ].map((metric) => (
              <div
                key={metric.title}
                style={{
                  padding: "14px",
                  background: "#f8fafc",
                  borderRadius: "8px",
                }}
              >
                <div style={{ color: "#64748b", fontSize: "12px" }}>
                  {metric.title}
                </div>
                <strong style={{ fontSize: "23px" }}>
                  {metric.value}
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Goal Gap Analysis</h3>

        {!latest ? (
          <p style={{ color: "#64748b" }}>
            Save an optimization snapshot to see goal performance.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "14px" }}>
            {goalChecks.map((goal) => {
              const achieved = goal.value >= goal.target;
              const gap = Math.max(0, goal.target - goal.value);

              return (
                <div
                  key={goal.name}
                  style={{
                    padding: "13px",
                    background: "#f8fafc",
                    borderRadius: "8px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>{goal.name}</strong>
                    <span
                      style={{
                        color: achieved ? "#15803d" : "#b45309",
                        fontWeight: 600,
                      }}
                    >
                      {achieved
                        ? "Target achieved"
                        : `Gap: ${gap.toFixed(1)} points`}
                    </span>
                  </div>

                  <div style={{ color: "#64748b", fontSize: "13px", marginTop: 5 }}>
                    Current: {goal.value.toFixed(1)}% · Target: {goal.target}%
                  </div>

                  <div
                    style={{
                      height: "9px",
                      background: "#e5e7eb",
                      borderRadius: "20px",
                      marginTop: "9px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${Math.max(0, Math.min(100, goal.value))}%`,
                        background: achieved ? "#16a34a" : "#2563eb",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {latest && previous && (
        <div style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Previous Snapshot Review</h3>

          <p style={{ color: "#64748b" }}>
            Comparing {previous.title} with {latest.title}.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "12px",
            }}
          >
            {[
              {
                name: "Score change",
                value: latest.score - previous.score,
              },
              {
                name: "Coverage change",
                value: latestCoverage - getCoverage(previous),
              },
              {
                name: "Planner progress change",
                value: latestPlanner - getPlannerProgress(previous),
              },
            ].map((item) => (
              <div
                key={item.name}
                style={{ padding: "12px", background: "#f8fafc", borderRadius: 8 }}
              >
                <div style={{ color: "#64748b", fontSize: "12px" }}>
                  {item.name}
                </div>
                <strong
                  style={{
                    fontSize: "22px",
                    color:
                      item.value > 0
                        ? "#15803d"
                        : item.value < 0
                          ? "#dc2626"
                          : "#64748b",
                  }}
                >
                  {item.value > 0 ? "+" : ""}
                  {item.value.toFixed(1)}
                </strong>
                <span style={{ color: "#64748b", fontSize: "12px" }}>
                  {" "}points
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Create Manual Decision</h3>

        <div style={{ display: "grid", gap: "12px" }}>
          <input
            style={inputStyle}
            placeholder="Decision title"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
          />

          <textarea
            style={{ ...inputStyle, minHeight: "85px", resize: "vertical" }}
            placeholder="Describe the improvement action..."
            value={newDescription}
            onChange={(event) => setNewDescription(event.target.value)}
          />

          <div
            style={{
              display: "flex",
              gap: "10px",
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <select
              style={{ ...inputStyle, maxWidth: "200px" }}
              value={newPriority}
              onChange={(event) =>
                setNewPriority(event.target.value as Priority)
              }
            >
              <option value="High">High priority</option>
              <option value="Medium">Medium priority</option>
              <option value="Low">Low priority</option>
            </select>

            <button style={primaryButton} onClick={addManualDecision}>
              Add Decision
            </button>
          </div>
        </div>
      </div>

      <div style={cardStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <h3 style={{ marginTop: 0 }}>Decision Management</h3>

          <button
            style={secondaryButton}
            onClick={exportCSV}
            disabled={filteredDecisions.length === 0}
          >
            Export CSV
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "10px",
            marginBottom: "18px",
          }}
        >
          <input
            style={inputStyle}
            placeholder="Search decisions..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            style={inputStyle}
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="All">All priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            style={inputStyle}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Rejected">Rejected</option>
          </select>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
            }}
          >
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(event) => setShowCompleted(event.target.checked)}
            />
            Show completed and rejected
          </label>
        </div>

        {filteredDecisions.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "25px",
              color: "#64748b",
              background: "#f8fafc",
              borderRadius: "8px",
            }}
          >
            No decisions found. Generate suggestions or create a manual decision.
          </div>
        ) : (
          <div style={{ display: "grid", gap: "14px" }}>
            {filteredDecisions.map((decision) => (
              <div
                key={decision.id}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: "10px",
                  padding: "15px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ flex: 1, minWidth: "180px" }}>
                    <h4 style={{ margin: "0 0 7px" }}>
                      {decision.title}
                    </h4>
                    <p
                      style={{
                        margin: "0 0 9px",
                        color: "#64748b",
                        fontSize: "13px",
                      }}
                    >
                      {decision.description}
                    </p>

                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        flexWrap: "wrap",
                        fontSize: "12px",
                      }}
                    >
                      <span
                        style={{
                          color: priorityColor(decision.priority),
                          fontWeight: 700,
                        }}
                      >
                        {decision.priority} priority
                      </span>

                      <span style={{ color: "#64748b" }}>
                        {decision.category}
                      </span>

                      <span style={{ color: "#64748b" }}>
                        Created: {formatDate(decision.createdAt)}
                      </span>
                    </div>
                  </div>

                  <button
                    style={{
                      ...secondaryButton,
                      color: "#dc2626",
                      borderColor: "#fecaca",
                    }}
                    onClick={() =>
                      setDecisions((current) =>
                        current.filter((item) => item.id !== decision.id)
                      )
                    }
                  >
                    Delete
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                    gap: "10px",
                    marginTop: "14px",
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        marginBottom: "5px",
                        color: "#64748b",
                      }}
                    >
                      Decision status
                    </label>

                    <select
                      style={inputStyle}
                      value={decision.status}
                      onChange={(event) =>
                        updateDecision(decision.id, {
                          status: event.target.value as DecisionStatus,
                        })
                      }
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12px",
                        marginBottom: "5px",
                        color: "#64748b",
                      }}
                    >
                      Priority
                    </label>

                    <select
                      style={inputStyle}
                      value={decision.priority}
                      onChange={(event) =>
                        updateDecision(decision.id, {
                          priority: event.target.value as Priority,
                        })
                      }
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                </div>

                <div style={{ marginTop: "12px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12px",
                      color: "#64748b",
                      marginBottom: "5px",
                    }}
                  >
                    Decision notes
                  </label>

                  <textarea
                    style={{
                      ...inputStyle,
                      minHeight: "65px",
                      resize: "vertical",
                    }}
                    placeholder="Add progress notes or explain the decision..."
                    value={
                      editingNotes[decision.id] ?? decision.notes
                    }
                    onChange={(event) =>
                      setEditingNotes((current) => ({
                        ...current,
                        [decision.id]: event.target.value,
                      }))
                    }
                    onBlur={() => {
                      if (editingNotes[decision.id] !== undefined) {
                        updateDecision(decision.id, {
                          notes: editingNotes[decision.id],
                        });

                        setEditingNotes((current) => {
                          const updated = { ...current };
                          delete updated[decision.id];
                          return updated;
                        });
                      }
                    }}
                  />
                </div>

                <div
                  style={{
                    marginTop: "10px",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: statusColor(decision.status),
                  }}
                >
                  Status: {decision.status}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div
        style={{
          color: "#64748b",
          fontSize: "12px",
          lineHeight: 1.6,
        }}
      >
        This decision center creates rule-based suggestions from saved
        optimization snapshots and goals. It does not automatically move
        furniture, change room assignments or execute planner actions.
        Decisions are stored locally in this browser.
      </div>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionCenter;
