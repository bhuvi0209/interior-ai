import { useEffect, useMemo, useState } from "react";

type OutcomeStatus =
  | "Successful"
  | "Partially Successful"
  | "Unsuccessful";

type Priority = "High" | "Medium" | "Low";

type TaskStatus =
  | "Pending"
  | "In Progress"
  | "Completed"
  | "Cancelled";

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

interface ImprovementTask {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  sourceOutcomeId: string;
  createdAt: string;
  updatedAt: string;
}

const OUTCOMES_KEY =
  "interior-ai-room-optimization-decision-outcomes";

const TASKS_KEY =
  "interior-ai-room-optimization-outcome-improvement-tasks";

const styles = {
  page: {
    width: "100%",
    padding: "24px",
    boxSizing: "border-box" as const,
    color: "#1f2937",
    fontFamily: "Arial, sans-serif",
  },
  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "18px",
    marginBottom: "16px",
  },
  heading: {
    fontSize: "24px",
    fontWeight: 700,
    margin: "0 0 8px",
  },
  subheading: {
    fontSize: "16px",
    fontWeight: 700,
    margin: "0 0 12px",
  },
  muted: {
    color: "#6b7280",
    fontSize: "13px",
  },
  input: {
    width: "100%",
    padding: "10px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    boxSizing: "border-box" as const,
    fontSize: "14px",
  },
  button: {
    padding: "9px 13px",
    border: "none",
    borderRadius: "7px",
    background: "#2563eb",
    color: "#ffffff",
    cursor: "pointer",
    fontWeight: 600,
  },
  secondaryButton: {
    padding: "9px 13px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    background: "#ffffff",
    color: "#374151",
    cursor: "pointer",
    fontWeight: 600,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "12px",
  },
  metric: {
    background: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    padding: "14px",
  },
  task: {
    border: "1px solid #e5e7eb",
    borderRadius: "9px",
    padding: "14px",
    marginTop: "12px",
  },
};

function readOutcomes(): ActionOutcome[] {
  try {
    const saved = localStorage.getItem(OUTCOMES_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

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
        typeof item.impactScore === "number"
      );
    });
  } catch {
    return [];
  }
}

function readTasks(): ImprovementTask[] {
  try {
    const saved = localStorage.getItem(TASKS_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is ImprovementTask => {
      return (
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.description === "string" &&
        ["High", "Medium", "Low"].includes(item.priority) &&
        ["Pending", "In Progress", "Completed", "Cancelled"].includes(
          item.status
        )
      );
    });
  } catch {
    return [];
  }
}

function getSuggestion(outcome: ActionOutcome): {
  title: string;
  description: string;
  priority: Priority;
} {
  if (outcome.outcome === "Unsuccessful") {
    return {
      title: `Review unsuccessful action: ${outcome.actionTitle}`,
      description:
        outcome.notes.trim() ||
        "Review why this action was unsuccessful, identify the cause, and define a revised approach before trying again.",
      priority: "High",
    };
  }

  if (outcome.outcome === "Partially Successful") {
    return {
      title: `Improve action: ${outcome.actionTitle}`,
      description:
        outcome.notes.trim() ||
        "Review what worked and what did not. Identify one change that could improve the result next time.",
      priority: "Medium",
    };
  }

  if (outcome.impactScore <= 2) {
    return {
      title: `Increase impact: ${outcome.actionTitle}`,
      description:
        "The outcome was successful but its recorded impact was low. Review whether the action can be improved to produce a stronger result.",
      priority: "Medium",
    };
  }

  return {
    title: `Document successful approach: ${outcome.actionTitle}`,
    description:
      "Record what worked well so the same approach can be reused for similar future decisions.",
    priority: "Low",
  };
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function formatDate(value: string): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString();
}

export default function FurnitureRoomAssignmentDecisionActionOutcomeImprovementPlanner() {
  const [outcomes, setOutcomes] = useState<ActionOutcome[]>(readOutcomes);
  const [tasks, setTasks] = useState<ImprovementTask[]>(readTasks);

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("Medium");

  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  }, [tasks]);

  const suggestions = useMemo(() => {
    return outcomes.map((outcome) => ({
      outcome,
      ...getSuggestion(outcome),
    }));
  }, [outcomes, refreshVersion]);

  const filteredTasks = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    return tasks.filter((task) => {
      const matchesSearch =
        !searchText ||
        task.title.toLowerCase().includes(searchText) ||
        task.description.toLowerCase().includes(searchText);

      const matchesPriority =
        priorityFilter === "All" || task.priority === priorityFilter;

      const matchesStatus =
        statusFilter === "All" || task.status === statusFilter;

      return matchesSearch && matchesPriority && matchesStatus;
    });
  }, [tasks, search, priorityFilter, statusFilter]);

  const pendingCount = tasks.filter(
    (task) => task.status === "Pending"
  ).length;

  const inProgressCount = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const completedCount = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const highPriorityCount = tasks.filter(
    (task) => task.priority === "High" && task.status !== "Completed"
  ).length;

  function saveTask(
    title: string,
    description: string,
    priority: Priority,
    sourceOutcomeId = ""
  ) {
    if (!title.trim()) {
      alert("Please enter an improvement task title.");
      return;
    }

    const now = new Date().toISOString();

    const task: ImprovementTask = {
      id: makeId(),
      title: title.trim(),
      description: description.trim(),
      priority,
      status: "Pending",
      sourceOutcomeId,
      createdAt: now,
      updatedAt: now,
    };

    setTasks((current) => [task, ...current]);
  }

  function addSuggestion(
    suggestion: (typeof suggestions)[number]
  ) {
    const alreadyAdded = tasks.some(
      (task) =>
        task.sourceOutcomeId === suggestion.outcome.id &&
        task.status !== "Cancelled"
    );

    if (alreadyAdded) {
      alert("An improvement task for this outcome already exists.");
      return;
    }

    saveTask(
      suggestion.title,
      suggestion.description,
      suggestion.priority,
      suggestion.outcome.id
    );
  }

  function updateTaskStatus(id: string, status: TaskStatus) {
    setTasks((current) =>
      current.map((task) =>
        task.id === id
          ? {
              ...task,
              status,
              updatedAt: new Date().toISOString(),
            }
          : task
      )
    );
  }

  function deleteTask(id: string) {
    if (!window.confirm("Delete this improvement task?")) return;

    setTasks((current) => current.filter((task) => task.id !== id));
  }

  function addManualTask() {
    if (!newTitle.trim()) {
      alert("Please enter a task title.");
      return;
    }

    saveTask(newTitle, newDescription, newPriority);

    setNewTitle("");
    setNewDescription("");
    setNewPriority("Medium");
  }

  function refreshData() {
    setOutcomes(readOutcomes());
    setRefreshVersion((current) => current + 1);
  }

  function exportCSV() {
    const headers = [
      "Title",
      "Description",
      "Priority",
      "Status",
      "Source Outcome ID",
      "Created At",
      "Updated At",
    ];

    const rows = filteredTasks.map((task) => [
      task.title,
      task.description,
      task.priority,
      task.status,
      task.sourceOutcomeId,
      task.createdAt,
      task.updatedAt,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "decision-outcome-improvement-tasks.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h2 style={styles.heading}>
          Decision Action Outcome Improvement Planner
        </h2>

        <p style={styles.muted}>
          Review recorded outcomes, create improvement tasks, and track
          progress toward better future decisions.
        </p>

        <button style={styles.secondaryButton} onClick={refreshData}>
          Refresh Outcome Data
        </button>
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Improvement Overview</h3>

        <div style={styles.grid}>
          <div style={styles.metric}>
            <div style={styles.muted}>Recorded Outcomes</div>
            <strong>{outcomes.length}</strong>
          </div>

          <div style={styles.metric}>
            <div style={styles.muted}>Total Tasks</div>
            <strong>{tasks.length}</strong>
          </div>

          <div style={styles.metric}>
            <div style={styles.muted}>Pending</div>
            <strong>{pendingCount}</strong>
          </div>

          <div style={styles.metric}>
            <div style={styles.muted}>In Progress</div>
            <strong>{inProgressCount}</strong>
          </div>

          <div style={styles.metric}>
            <div style={styles.muted}>Completed</div>
            <strong>{completedCount}</strong>
          </div>

          <div style={styles.metric}>
            <div style={styles.muted}>Open High Priority</div>
            <strong>{highPriorityCount}</strong>
          </div>
        </div>
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Suggested Improvements</h3>

        <p style={styles.muted}>
          Suggestions are generated from the outcome records currently
          saved in your browser. Add a suggestion to turn it into a
          trackable task.
        </p>

        {suggestions.length === 0 ? (
          <p>No outcome records found. Record outcomes first, then refresh.</p>
        ) : (
          suggestions.map((suggestion) => (
            <div
              key={suggestion.outcome.id}
              style={styles.task}
            >
              <strong>{suggestion.title}</strong>

              <p style={{ margin: "8px 0" }}>
                {suggestion.description}
              </p>

              <p style={styles.muted}>
                Outcome: {suggestion.outcome.outcome} | Impact score:{" "}
                {suggestion.outcome.impactScore} | Priority:{" "}
                {suggestion.priority} | Recorded:{" "}
                {formatDate(suggestion.outcome.recordedAt)}
              </p>

              <button
                style={styles.button}
                onClick={() => addSuggestion(suggestion)}
              >
                Add to Improvement Tasks
              </button>
            </div>
          ))
        )}
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Create a Manual Improvement Task</h3>

        <div style={{ display: "grid", gap: "12px" }}>
          <input
            style={styles.input}
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            placeholder="Improvement task title"
          />

          <textarea
            style={{ ...styles.input, minHeight: "90px" }}
            value={newDescription}
            onChange={(event) => setNewDescription(event.target.value)}
            placeholder="Describe what needs to improve..."
          />

          <select
            style={styles.input}
            value={newPriority}
            onChange={(event) =>
              setNewPriority(event.target.value as Priority)
            }
          >
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <button style={styles.button} onClick={addManualTask}>
            Create Improvement Task
          </button>
        </div>
      </div>

      <div style={styles.card}>
        <h3 style={styles.subheading}>Improvement Task Tracker</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          <input
            style={styles.input}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks..."
          />

          <select
            style={styles.input}
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            style={styles.input}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <div style={{ marginBottom: "14px" }}>
          <button style={styles.secondaryButton} onClick={exportCSV}>
            Export Tasks to CSV
          </button>
        </div>

        {filteredTasks.length === 0 ? (
          <p>No improvement tasks match your filters.</p>
        ) : (
          filteredTasks.map((task) => (
            <div key={task.id} style={styles.task}>
              <strong>{task.title}</strong>

              <p style={{ margin: "8px 0" }}>{task.description}</p>

              <p style={styles.muted}>
                Priority: {task.priority} | Created:{" "}
                {formatDate(task.createdAt)}
              </p>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  alignItems: "center",
                }}
              >
                <select
                  style={{ ...styles.input, width: "auto", minWidth: "150px" }}
                  value={task.status}
                  onChange={(event) =>
                    updateTaskStatus(
                      task.id,
                      event.target.value as TaskStatus
                    )
                  }
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>

                <button
                  style={styles.secondaryButton}
                  onClick={() => deleteTask(task.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <p style={styles.muted}>
        Tasks are stored in this browser using localStorage. Clearing
        browser site data may remove them. This planner does not
        automatically change furniture assignments or execute decisions.
      </p>
    </div>
  );
}