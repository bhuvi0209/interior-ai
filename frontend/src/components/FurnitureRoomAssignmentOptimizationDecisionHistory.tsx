
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { FurnitureItem } from "../types/Project";

type Priority = "High" | "Medium" | "Low";

type DecisionStatus =
  | "Pending"
  | "In Progress"
  | "Completed"
  | "Rejected";

interface Decision {
  id: string;
  title: string;
  description?: string;
  category?: string;
  priority: Priority;
  status: DecisionStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface DecisionSnapshot {
  id: string;
  title: string;
  createdAt: string;
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  rejected: number;
  high: number;
  medium: number;
  low: number;
  performanceScore: number;
  decisions: Decision[];
}

interface Props {
  furniture: FurnitureItem[];
}

const DECISION_KEY =
  "interior-ai-room-optimization-decisions";

const HISTORY_KEY =
  "interior-ai-room-optimization-decision-history";

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 18,
  boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  background: "#ffffff",
  color: "#111827",
};

const mutedText: CSSProperties = {
  color: "#6b7280",
  fontSize: 13,
};

const buttonStyle: CSSProperties = {
  border: "none",
  borderRadius: 8,
  padding: "9px 14px",
  background: "#2563eb",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
};

function readDecisions(): Decision[] {
  try {
    const saved = localStorage.getItem(DECISION_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is Decision =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.status === "string"
    );
  } catch (error) {
    console.error("Unable to read decisions:", error);
    return [];
  }
}

function readSnapshots(): DecisionSnapshot[] {
  try {
    const saved = localStorage.getItem(HISTORY_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is DecisionSnapshot =>
        item !== null &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        Array.isArray(item.decisions)
    );
  } catch (error) {
    console.error("Unable to read decision history:", error);
    return [];
  }
}

function getMetrics(decisions: Decision[]) {
  const total = decisions.length;

  const pending = decisions.filter(
    (item) => item.status === "Pending"
  ).length;

  const inProgress = decisions.filter(
    (item) => item.status === "In Progress"
  ).length;

  const completed = decisions.filter(
    (item) => item.status === "Completed"
  ).length;

  const rejected = decisions.filter(
    (item) => item.status === "Rejected"
  ).length;

  const high = decisions.filter(
    (item) => item.priority === "High"
  ).length;

  const medium = decisions.filter(
    (item) => item.priority === "Medium"
  ).length;

  const low = decisions.filter(
    (item) => item.priority === "Low"
  ).length;

  const performanceScore =
    total === 0
      ? 0
      : Math.round(
          ((completed + inProgress * 0.5) / total) * 100
        );

  return {
    total,
    pending,
    inProgress,
    completed,
    rejected,
    high,
    medium,
    low,
    performanceScore,
  };
}

function formatDate(value: string): string {
  if (!value) return "Unknown date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleString();
}

function escapeCsv(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function downloadCsv(snapshots: DecisionSnapshot[]) {
  const headers = [
    "Snapshot Title",
    "Snapshot Date",
    "Total Decisions",
    "Pending",
    "In Progress",
    "Completed",
    "Rejected",
    "High Priority",
    "Medium Priority",
    "Low Priority",
    "Performance Score",
  ];

  const rows = snapshots.map((snapshot) => [
    snapshot.title,
    snapshot.createdAt,
    snapshot.total,
    snapshot.pending,
    snapshot.inProgress,
    snapshot.completed,
    snapshot.rejected,
    snapshot.high,
    snapshot.medium,
    snapshot.low,
    `${snapshot.performanceScore}%`,
  ]);

  const csv = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "furniture-decision-history.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function downloadSnapshotDetails(snapshot: DecisionSnapshot) {
  const headers = [
    "Decision",
    "Description",
    "Category",
    "Priority",
    "Status",
    "Notes",
    "Created At",
    "Updated At",
  ];

  const rows = snapshot.decisions.map((decision) => [
    decision.title,
    decision.description || "",
    decision.category || "Uncategorized",
    decision.priority,
    decision.status,
    decision.notes || "",
    decision.createdAt,
    decision.updatedAt,
  ]);

  const csv = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `decision-snapshot-${snapshot.id}.csv`;
  link.click();

  URL.revokeObjectURL(url);
}

function FurnitureRoomAssignmentOptimizationDecisionHistory({
  furniture,
}: Props) {
  const [decisions, setDecisions] = useState<Decision[]>(readDecisions);
  const [snapshots, setSnapshots] =
    useState<DecisionSnapshot[]>(readSnapshots);

  const [snapshotTitle, setSnapshotTitle] = useState("");
  const [search, setSearch] = useState("");
  const [selectedSnapshotId, setSelectedSnapshotId] =
    useState<string | null>(null);


  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(snapshots));
    } catch (error) {
      console.error("Unable to save decision history:", error);
    }
  }, [snapshots]);

  const currentMetrics = useMemo(
    () => getMetrics(decisions),
    [decisions]
  );

  const sortedSnapshots = useMemo(() => {
    return [...snapshots].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );
  }, [snapshots]);

  const filteredSnapshots = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return sortedSnapshots;

    return sortedSnapshots.filter(
      (snapshot) =>
        snapshot.title.toLowerCase().includes(query) ||
        formatDate(snapshot.createdAt).toLowerCase().includes(query)
    );
  }, [sortedSnapshots, search]);

  const selectedSnapshot = sortedSnapshots.find(
    (snapshot) => snapshot.id === selectedSnapshotId
  );

  const latestSnapshot = sortedSnapshots[0];
  const previousSnapshot = sortedSnapshots[1];

  const comparison = useMemo(() => {
    if (!latestSnapshot || !previousSnapshot) return null;

    return {
      total:
        latestSnapshot.total - previousSnapshot.total,
      completed:
        latestSnapshot.completed - previousSnapshot.completed,
      pending:
        latestSnapshot.pending - previousSnapshot.pending,
      performanceScore:
        latestSnapshot.performanceScore -
        previousSnapshot.performanceScore,
    };
  }, [latestSnapshot, previousSnapshot]);

  function refreshCurrentDecisions() {
  setDecisions(readDecisions());
}

  function saveSnapshot() {
    const title =
      snapshotTitle.trim() ||
      `Decision Snapshot ${new Date().toLocaleString()}`;

    const now = new Date().toISOString();

    const metrics = getMetrics(decisions);

    const snapshot: DecisionSnapshot = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      createdAt: now,
      ...metrics,
      decisions: decisions.map((decision) => ({ ...decision })),
    };

    setSnapshots((previous) => [snapshot, ...previous]);
    setSelectedSnapshotId(snapshot.id);
    setSnapshotTitle("");
  }

  function deleteSnapshot(id: string) {
    const confirmed = window.confirm(
      "Delete this saved decision snapshot?"
    );

    if (!confirmed) return;

    setSnapshots((previous) =>
      previous.filter((snapshot) => snapshot.id !== id)
    );

    if (selectedSnapshotId === id) {
      setSelectedSnapshotId(null);
    }
  }

  function clearHistory() {
    if (snapshots.length === 0) return;

    const confirmed = window.confirm(
      "Delete all saved decision snapshots? This cannot be undone."
    );

    if (!confirmed) return;

    setSnapshots([]);
    setSelectedSnapshotId(null);
  }

  const summaryCards = [
    {
      label: "Current Decisions",
      value: currentMetrics.total,
      color: "#2563eb",
    },
    {
      label: "Saved Snapshots",
      value: snapshots.length,
      color: "#7c3aed",
    },
    {
      label: "Current Completed",
      value: currentMetrics.completed,
      color: "#059669",
    },
    {
      label: "Current Pending",
      value: currentMetrics.pending,
      color: "#d97706",
    },
    {
      label: "Current Performance",
      value: `${currentMetrics.performanceScore}%`,
      color: "#0891b2",
    },
  ];

  return (
    <div
      style={{
        padding: 24,
        background: "#f9fafb",
        borderRadius: 14,
        display: "flex",
        flexDirection: "column",
        gap: 22,
        color: "#111827",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 24 }}>
            Decision History & Archive
          </h2>

          <p style={{ ...mutedText, marginTop: 7 }}>
            Save, review, compare, and export historical decision records.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={buttonStyle}
            onClick={refreshCurrentDecisions}
          >
            Refresh Decisions
          </button>

          <button
            type="button"
            style={{
              ...buttonStyle,
              background: "#059669",
            }}
            onClick={saveSnapshot}
          >
            Save Snapshot
          </button>
        </div>
      </div>

      <div style={cardStyle}>
        <strong>Current Project Furniture</strong>
        <p style={{ ...mutedText, margin: "5px 0 0" }}>
          Furniture items in the current project: {furniture.length}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 12,
        }}
      >
        {summaryCards.map((card) => (
          <div key={card.label} style={cardStyle}>
            <p style={{ ...mutedText, margin: 0 }}>
              {card.label}
            </p>
            <h2
              style={{
                color: card.color,
                fontSize: 27,
                margin: "10px 0 0",
              }}
            >
              {card.value}
            </h2>
          </div>
        ))}
      </div>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Create a Decision Snapshot</h3>

        <p style={mutedText}>
          First refresh the current decisions if you recently changed them
          in Day 112. Then save a snapshot to archive their current status.
        </p>

        <input
          style={inputStyle}
          value={snapshotTitle}
          onChange={(event) => setSnapshotTitle(event.target.value)}
          placeholder="Snapshot title (optional)"
        />

        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            style={buttonStyle}
            onClick={saveSnapshot}
          >
            Save Current Decision Snapshot
          </button>
        </div>

        {decisions.length === 0 && (
          <p style={{ ...mutedText, marginBottom: 0 }}>
            There are currently no decisions to save. You can still save
            an empty snapshot if you want to record this state.
          </p>
        )}
      </section>

      <section style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>Latest Snapshot Comparison</h3>

        {!latestSnapshot ? (
          <p style={mutedText}>
            No snapshots have been saved yet.
          </p>
        ) : !previousSnapshot || !comparison ? (
          <p style={mutedText}>
            Save at least two snapshots to compare changes over time.
          </p>
        ) : (
          <>
            <p style={mutedText}>
              Comparing "{latestSnapshot.title}" with
              {" "}"{previousSnapshot.title}".
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(150px, 1fr))",
                gap: 12,
              }}
            >
              {[
                {
                  label: "Total Decisions",
                  value: comparison.total,
                },
                {
                  label: "Completed Decisions",
                  value: comparison.completed,
                },
                {
                  label: "Pending Decisions",
                  value: comparison.pending,
                },
                {
                  label: "Performance Score",
                  value: `${comparison.performanceScore > 0 ? "+" : ""}${comparison.performanceScore} points`,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    padding: 12,
                    background: "#f9fafb",
                    borderRadius: 8,
                  }}
                >
                  <p style={{ ...mutedText, margin: 0 }}>
                    {item.label}
                  </p>
                  <h3 style={{ marginBottom: 0 }}>
                    {typeof item.value === "number" && item.value > 0
  ? `+${item.value}`
  : item.value}
                  </h3>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <section style={cardStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <h3 style={{ margin: 0 }}>Snapshot Archive</h3>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              style={{
                ...buttonStyle,
                background: "#059669",
              }}
              onClick={() => downloadCsv(filteredSnapshots)}
              disabled={filteredSnapshots.length === 0}
            >
              Export Archive CSV
            </button>

            <button
              type="button"
              style={{
                ...buttonStyle,
                background: "#dc2626",
              }}
              onClick={clearHistory}
              disabled={snapshots.length === 0}
            >
              Clear Archive
            </button>
          </div>
        </div>

        <input
          style={{ ...inputStyle, marginTop: 14 }}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search snapshots by title or date..."
        />

        <p style={mutedText}>
          Showing {filteredSnapshots.length} of {snapshots.length} snapshots.
        </p>

        {filteredSnapshots.length === 0 ? (
          <p style={mutedText}>
            No saved snapshots found. Save your first snapshot above.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {filteredSnapshots.map((snapshot) => (
              <div
                key={snapshot.id}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: 10,
                  padding: 14,
                  background:
                    selectedSnapshotId === snapshot.id
                      ? "#eff6ff"
                      : "#ffffff",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <strong>{snapshot.title}</strong>

                    <p style={{ ...mutedText, margin: "5px 0" }}>
                      {formatDate(snapshot.createdAt)}
                    </p>

                    <p style={{ ...mutedText, margin: 0 }}>
                      {snapshot.total} decisions ·{" "}
                      {snapshot.completed} completed ·{" "}
                      {snapshot.pending} pending ·{" "}
                      {snapshot.performanceScore}% performance
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      style={buttonStyle}
                      onClick={() =>
                        setSelectedSnapshotId(
                          selectedSnapshotId === snapshot.id
                            ? null
                            : snapshot.id
                        )
                      }
                    >
                      {selectedSnapshotId === snapshot.id
                        ? "Close Details"
                        : "View Details"}
                    </button>

                    <button
                      type="button"
                      style={{
                        ...buttonStyle,
                        background: "#059669",
                      }}
                      onClick={() => downloadSnapshotDetails(snapshot)}
                    >
                      Export Details
                    </button>

                    <button
                      type="button"
                      style={{
                        ...buttonStyle,
                        background: "#dc2626",
                      }}
                      onClick={() => deleteSnapshot(snapshot.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedSnapshot && (
        <section style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Archived Snapshot Details</h3>

          <p style={mutedText}>
            {selectedSnapshot.title} ·{" "}
            {formatDate(selectedSnapshot.createdAt)}
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(130px, 1fr))",
              gap: 10,
            }}
          >
            {[
              ["Total", selectedSnapshot.total],
              ["Pending", selectedSnapshot.pending],
              ["In Progress", selectedSnapshot.inProgress],
              ["Completed", selectedSnapshot.completed],
              ["Rejected", selectedSnapshot.rejected],
              ["High Priority", selectedSnapshot.high],
              ["Medium Priority", selectedSnapshot.medium],
              ["Low Priority", selectedSnapshot.low],
              ["Performance", `${selectedSnapshot.performanceScore}%`],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                style={{
                  background: "#f9fafb",
                  padding: 12,
                  borderRadius: 8,
                }}
              >
                <p style={{ ...mutedText, margin: 0 }}>
                  {label}
                </p>
                <strong style={{ fontSize: 21 }}>{value}</strong>
              </div>
            ))}
          </div>

          <h4>Decisions in this Snapshot</h4>

          {selectedSnapshot.decisions.length === 0 ? (
            <p style={mutedText}>
              This snapshot contains no decisions.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  minWidth: 580,
                  borderCollapse: "collapse",
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr style={{ background: "#f3f4f6" }}>
                    {[
                      "Decision",
                      "Category",
                      "Priority",
                      "Status",
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {selectedSnapshot.decisions.map((decision) => (
                    <tr key={decision.id}>
                      <td
                        style={{
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        <strong>{decision.title}</strong>
                      </td>

                      <td
                        style={{
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {decision.category || "Uncategorized"}
                      </td>

                      <td
                        style={{
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {decision.priority}
                      </td>

                      <td
                        style={{
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        {decision.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <p style={{ ...mutedText, margin: 0 }}>
        Decision snapshots are stored in this browser's localStorage.
        They are separate copies of decision records and will not change
        when the original Day 112 decisions are edited later.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentOptimizationDecisionHistory;
