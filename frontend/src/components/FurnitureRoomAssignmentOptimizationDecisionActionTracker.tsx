
import { useMemo, useState } from "react";
import type { FormEvent, CSSProperties } from "react";

type Priority = "High" | "Medium" | "Low";
type ActionStatus = "Pending" | "In Progress" | "Completed" | "Cancelled";

interface DecisionAction {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  status: ActionStatus;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY =
  "interior-ai-room-optimization-decision-actions";

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: "12px",
  padding: "18px",
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  border: "1px solid #d1d5db",
  borderRadius: "8px",
  background: "#ffffff",
  color: "#111827",
};

const buttonStyle: CSSProperties = {
  padding: "10px 14px",
  border: "none",
  borderRadius: "8px",
  fontWeight: 600,
  cursor: "pointer",
};

function readActions(): DecisionAction[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is DecisionAction => {
      return (
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.description === "string" &&
        typeof item.priority === "string" &&
        typeof item.status === "string" &&
        typeof item.dueDate === "string" &&
        typeof item.createdAt === "string" &&
        typeof item.updatedAt === "string"
      );
    });
  } catch {
    return [];
  }
}

function saveActions(actions: DecisionAction[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(actions));
  } catch {
    // Storage may be unavailable or full.
  }
}

function formatDate(value: string): string {
  if (!value) return "Not set";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    const fallback = new Date(value);
    return Number.isNaN(fallback.getTime())
      ? "Invalid date"
      : fallback.toLocaleDateString();
  }

  return date.toLocaleDateString();
}

function isOverdue(action: DecisionAction): boolean {
  if (
    !action.dueDate ||
    action.status === "Completed" ||
    action.status === "Cancelled"
  ) {
    return false;
  }

  const due = new Date(`${action.dueDate}T23:59:59`);
  return !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
}

function getPriorityColor(priority: Priority): string {
  if (priority === "High") return "#dc2626";
  if (priority === "Medium") return "#d97706";
  return "#059669";
}

function escapeCsv(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function exportActions(actions: DecisionAction[]): void {
  const rows = [
    [
      "Title",
      "Description",
      "Priority",
      "Status",
      "Due Date",
      "Created At",
      "Updated At",
      "Overdue",
    ],
    ...actions.map((action) => [
      action.title,
      action.description,
      action.priority,
      action.status,
      action.dueDate,
      action.createdAt,
      action.updatedAt,
      isOverdue(action) ? "Yes" : "No",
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
  link.download = "decision-action-tracker.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function FurnitureRoomAssignmentOptimizationDecisionActionTracker() {
  const [actions, setActions] = useState<DecisionAction[]>(readActions);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("Medium");
  const [dueDate, setDueDate] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] =
    useState<Priority>("Medium");
  const [editDueDate, setEditDueDate] = useState("");

  const updateActions = (next: DecisionAction[]) => {
    setActions(next);
    saveActions(next);
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("Medium");
    setDueDate("");
  };

  const handleAddAction = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!title.trim()) return;

    const now = new Date().toISOString();

    const newAction: DecisionAction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      title: title.trim(),
      description: description.trim(),
      priority,
      status: "Pending",
      dueDate,
      createdAt: now,
      updatedAt: now,
    };

    updateActions([newAction, ...actions]);
    resetForm();
  };

  const updateStatus = (
    id: string,
    status: ActionStatus
  ) => {
    const next = actions.map((action) =>
      action.id === id
        ? {
            ...action,
            status,
            updatedAt: new Date().toISOString(),
          }
        : action
    );

    updateActions(next);
  };

  const deleteAction = (id: string) => {
    if (!window.confirm("Delete this action?")) return;

    updateActions(actions.filter((action) => action.id !== id));

    if (editingId === id) {
      setEditingId(null);
    }
  };

  const startEditing = (action: DecisionAction) => {
    setEditingId(action.id);
    setEditTitle(action.title);
    setEditDescription(action.description);
    setEditPriority(action.priority);
    setEditDueDate(action.dueDate);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditTitle("");
    setEditDescription("");
    setEditPriority("Medium");
    setEditDueDate("");
  };

  const saveEdit = (id: string) => {
    if (!editTitle.trim()) return;

    const next = actions.map((action) =>
      action.id === id
        ? {
            ...action,
            title: editTitle.trim(),
            description: editDescription.trim(),
            priority: editPriority,
            dueDate: editDueDate,
            updatedAt: new Date().toISOString(),
          }
        : action
    );

    updateActions(next);
    cancelEditing();
  };

  const filteredActions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return actions
      .filter((action) => {
        const matchesSearch =
          !query ||
          action.title.toLowerCase().includes(query) ||
          action.description.toLowerCase().includes(query);

        const matchesStatus =
          statusFilter === "All" || action.status === statusFilter;

        const matchesPriority =
          priorityFilter === "All" ||
          action.priority === priorityFilter;

        return matchesSearch && matchesStatus && matchesPriority;
      })
      .sort((a, b) => {
        const aOverdue = isOverdue(a);
        const bOverdue = isOverdue(b);

        if (aOverdue !== bOverdue) {
          return aOverdue ? -1 : 1;
        }

        const priorityOrder: Record<Priority, number> = {
          High: 0,
          Medium: 1,
          Low: 2,
        };

        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
  }, [actions, search, statusFilter, priorityFilter]);

  const total = actions.length;
  const pending = actions.filter(
    (action) => action.status === "Pending"
  ).length;
  const inProgress = actions.filter(
    (action) => action.status === "In Progress"
  ).length;
  const completed = actions.filter(
    (action) => action.status === "Completed"
  ).length;
  const cancelled = actions.filter(
    (action) => action.status === "Cancelled"
  ).length;
  const overdue = actions.filter(isOverdue).length;
  const highPriority = actions.filter(
    (action) =>
      action.priority === "High" &&
      action.status !== "Completed" &&
      action.status !== "Cancelled"
  ).length;

  const completionRate =
    total > 0 ? Math.round((completed / total) * 100) : 0;

  const clearAllActions = () => {
    if (
      actions.length === 0 ||
      !window.confirm("Delete all saved decision actions?")
    ) {
      return;
    }

    updateActions([]);
    cancelEditing();
  };

  return (
    <div
      style={{
        padding: "24px",
        borderRadius: "16px",
        background: "#f9fafb",
        color: "#111827",
        display: "flex",
        flexDirection: "column",
        gap: "22px",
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
          <h2 style={{ margin: 0, fontSize: "24px" }}>
            Decision Action Tracker
          </h2>
          <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
            Create, organize, and track optimization follow-up tasks.
          </p>
        </div>

        <button
          type="button"
          style={{
            ...buttonStyle,
            background: "#059669",
            color: "#ffffff",
          }}
          onClick={() => exportActions(filteredActions)}
        >
          Export CSV
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "12px",
        }}
      >
        {[
          { label: "Total Actions", value: total },
          { label: "Pending", value: pending },
          { label: "In Progress", value: inProgress },
          { label: "Completed", value: completed },
          { label: "Overdue", value: overdue },
          { label: "High Priority", value: highPriority },
        ].map((item) => (
          <div key={item.label} style={cardStyle}>
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                color: "#6b7280",
              }}
            >
              {item.label}
            </p>
            <h2 style={{ margin: "10px 0 0", fontSize: "28px" }}>
              {item.value}
            </h2>
          </div>
        ))}
      </div>

      <div style={cardStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <strong>Action Completion Rate</strong>
          <strong>{completionRate}%</strong>
        </div>

        <div
          style={{
            height: "10px",
            background: "#e5e7eb",
            borderRadius: "20px",
            overflow: "hidden",
            marginTop: "12px",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${completionRate}%`,
              background: "#059669",
            }}
          />
        </div>

        <p style={{ color: "#6b7280", fontSize: "13px" }}>
          {completed} completed out of {total} saved actions.
          {cancelled > 0 ? ` ${cancelled} cancelled.` : ""}
        </p>
      </div>

      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Create New Action</h3>

        <form
          onSubmit={handleAddAction}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "12px",
          }}
        >
          <div style={{ gridColumn: "1 / -1" }}>
            <label
              htmlFor="decision-action-title"
              style={{ display: "block", marginBottom: "6px" }}
            >
              Action Title *
            </label>
            <input
              id="decision-action-title"
              style={inputStyle}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Enter action title"
              required
            />
          </div>

          <div style={{ gridColumn: "1 / -1" }}>
            <label
              htmlFor="decision-action-description"
              style={{ display: "block", marginBottom: "6px" }}
            >
              Description
            </label>
            <textarea
              id="decision-action-description"
              style={{
                ...inputStyle,
                minHeight: "85px",
                resize: "vertical",
              }}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe what needs to be done"
            />
          </div>

          <div>
            <label
              htmlFor="decision-action-priority"
              style={{ display: "block", marginBottom: "6px" }}
            >
              Priority
            </label>
            <select
              id="decision-action-priority"
              style={inputStyle}
              value={priority}
              onChange={(event) =>
                setPriority(event.target.value as Priority)
              }
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="decision-action-due-date"
              style={{ display: "block", marginBottom: "6px" }}
            >
              Due Date
            </label>
            <input
              id="decision-action-due-date"
              type="date"
              style={inputStyle}
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </div>

          <div
            style={{
              gridColumn: "1 / -1",
              display: "flex",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <button
              type="submit"
              style={{
                ...buttonStyle,
                background: "#2563eb",
                color: "#ffffff",
              }}
            >
              Add Action
            </button>

            <button
              type="button"
              style={{
                ...buttonStyle,
                background: "#e5e7eb",
                color: "#111827",
              }}
              onClick={resetForm}
            >
              Clear Form
            </button>
          </div>
        </form>
      </div>

      <div style={cardStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <h3 style={{ margin: 0 }}>Saved Actions</h3>

          <button
            type="button"
            style={{
              ...buttonStyle,
              background: "#fee2e2",
              color: "#b91c1c",
            }}
            onClick={clearAllActions}
            disabled={actions.length === 0}
          >
            Clear All Actions
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "10px",
            margin: "16px 0",
          }}
        >
          <input
            style={inputStyle}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search actions..."
          />

          <select
            style={inputStyle}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <select
            style={inputStyle}
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        <p style={{ color: "#6b7280", fontSize: "13px" }}>
          Showing {filteredActions.length} of {total} actions.
        </p>

        {filteredActions.length === 0 ? (
          <p style={{ color: "#6b7280" }}>
            No actions found. Create an action above to get started.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {filteredActions.map((action) => {
              const overdueAction = isOverdue(action);
              const isEditing = editingId === action.id;

              return (
                <div
                  key={action.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: "10px",
                    padding: "15px",
                    background: "#ffffff",
                  }}
                >
                  {isEditing ? (
                    <div style={{ display: "grid", gap: "10px" }}>
                      <input
                        style={inputStyle}
                        value={editTitle}
                        onChange={(event) =>
                          setEditTitle(event.target.value)
                        }
                        placeholder="Action title"
                      />

                      <textarea
                        style={{
                          ...inputStyle,
                          minHeight: "75px",
                        }}
                        value={editDescription}
                        onChange={(event) =>
                          setEditDescription(event.target.value)
                        }
                        placeholder="Description"
                      />

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fit, minmax(150px, 1fr))",
                          gap: "10px",
                        }}
                      >
                        <select
                          style={inputStyle}
                          value={editPriority}
                          onChange={(event) =>
                            setEditPriority(
                              event.target.value as Priority
                            )
                          }
                        >
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>

                        <input
                          type="date"
                          style={inputStyle}
                          value={editDueDate}
                          onChange={(event) =>
                            setEditDueDate(event.target.value)
                          }
                        />
                      </div>

                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          style={{
                            ...buttonStyle,
                            background: "#059669",
                            color: "#ffffff",
                          }}
                          onClick={() => saveEdit(action.id)}
                        >
                          Save Changes
                        </button>

                        <button
                          type="button"
                          style={{
                            ...buttonStyle,
                            background: "#e5e7eb",
                            color: "#111827",
                          }}
                          onClick={cancelEditing}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: "10px",
                        }}
                      >
                        <div style={{ flex: "1 1 220px" }}>
                          <strong style={{ fontSize: "16px" }}>
                            {action.title}
                          </strong>

                          {action.description && (
                            <p
                              style={{
                                margin: "7px 0",
                                color: "#6b7280",
                              }}
                            >
                              {action.description}
                            </p>
                          )}
                        </div>

                        <span
                          style={{
                            color: getPriorityColor(action.priority),
                            fontWeight: 700,
                            fontSize: "13px",
                          }}
                        >
                          {action.priority} Priority
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "12px",
                          margin: "10px 0",
                          color: "#6b7280",
                          fontSize: "13px",
                        }}
                      >
                        <span>Status: {action.status}</span>
                        <span>
                          Due: {formatDate(action.dueDate)}
                        </span>
                        <span>
                          Created:{" "}
                          {new Date(action.createdAt).toLocaleDateString()}
                        </span>
                        {overdueAction && (
                          <strong style={{ color: "#dc2626" }}>
                            Overdue
                          </strong>
                        )}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <select
                          aria-label={`Status for ${action.title}`}
                          style={{
                            ...inputStyle,
                            width: "auto",
                            minWidth: "145px",
                          }}
                          value={action.status}
                          onChange={(event) =>
                            updateStatus(
                              action.id,
                              event.target.value as ActionStatus
                            )
                          }
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>

                        <button
                          type="button"
                          style={{
                            ...buttonStyle,
                            background: "#dbeafe",
                            color: "#1d4ed8",
                          }}
                          onClick={() => startEditing(action)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          style={{
                            ...buttonStyle,
                            background: "#fee2e2",
                            color: "#b91c1c",
                          }}
                          onClick={() => deleteAction(action.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p style={{ margin: 0, color: "#6b7280", fontSize: "12px" }}>
        Actions are stored locally in this browser under: {STORAGE_KEY}.
        They are separate from your Day 112 decisions and Day 115 archive.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionActionTracker;
