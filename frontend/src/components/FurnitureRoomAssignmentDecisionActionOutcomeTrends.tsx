import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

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

interface MonthlyTrend {
  key: string;
  label: string;
  total: number;
  successful: number;
  partial: number;
  unsuccessful: number;
  successRate: number;
  averageImpact: number;
}

const OUTCOMES_KEY =
  "interior-ai-room-optimization-decision-outcomes";

const styles: Record<string, CSSProperties> = {
  container: {
    width: "100%",
    padding: "24px",
    boxSizing: "border-box",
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
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
    gap: "12px",
    marginBottom: "22px",
  },
  summaryCard: {
    padding: "16px",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    background: "#f8fafc",
    minWidth: 0,
  },
  summaryLabel: {
    color: "#64748b",
    fontSize: "12px",
    marginBottom: "8px",
  },
  summaryValue: {
    fontSize: "24px",
    fontWeight: 700,
    overflowWrap: "anywhere",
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
    marginBottom: "18px",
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
  chartRow: {
    display: "grid",
    gridTemplateColumns: "minmax(85px, 115px) 1fr 45px",
    alignItems: "center",
    gap: "10px",
    marginBottom: "14px",
    fontSize: "13px",
  },
  barTrack: {
    height: "14px",
    borderRadius: "20px",
    overflow: "hidden",
    background: "#e2e8f0",
    display: "flex",
  },
  record: {
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    padding: "14px",
    marginBottom: "10px",
  },
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readOutcomes(): ActionOutcome[] {
  try {
    const raw = localStorage.getItem(OUTCOMES_KEY);

    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is ActionOutcome => {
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
    });
  } catch {
    return [];
  }
}

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function getMonthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);

  const date = new Date(year, month - 1, 1);

  return date.toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });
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

function FurnitureRoomAssignmentDecisionActionOutcomeTrends() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("12");
  const [outcomeFilter, setOutcomeFilter] = useState("All");

  const outcomes = useMemo(() => {
    return readOutcomes();
  }, [refreshVersion]);

  const filteredOutcomes = useMemo(() => {
    const query = search.trim().toLowerCase();
    const now = new Date();

    const cutoff = new Date(
      now.getFullYear(),
      now.getMonth() - Number(period) + 1,
      1
    );

    return outcomes.filter((item) => {
      const date = new Date(item.recordedAt);

      const validDate = !Number.isNaN(date.getTime());

      const matchesPeriod =
        period === "All" ||
        (validDate && date >= cutoff);

      const matchesSearch =
        item.actionTitle.toLowerCase().includes(query) ||
        item.notes.toLowerCase().includes(query);

      const matchesOutcome =
        outcomeFilter === "All" ||
        item.outcome === outcomeFilter;

      return (
        validDate &&
        matchesPeriod &&
        matchesSearch &&
        matchesOutcome
      );
    });
  }, [outcomes, search, period, outcomeFilter]);

  const monthlyTrends = useMemo<MonthlyTrend[]>(() => {
    const monthMap = new Map<string, ActionOutcome[]>();

    filteredOutcomes.forEach((item) => {
      const date = new Date(item.recordedAt);

      if (Number.isNaN(date.getTime())) return;

      const key = getMonthKey(date);
      const existing = monthMap.get(key) ?? [];

      existing.push(item);
      monthMap.set(key, existing);
    });

    return Array.from(monthMap.entries())
      .map(([key, records]) => {
        const successful = records.filter(
          (item) => item.outcome === "Successful"
        ).length;

        const partial = records.filter(
          (item) => item.outcome === "Partially Successful"
        ).length;

        const unsuccessful = records.filter(
          (item) => item.outcome === "Unsuccessful"
        ).length;

        const total = records.length;

        const impactTotal = records.reduce(
          (sum, item) => sum + item.impactScore,
          0
        );

        return {
          key,
          label: getMonthLabel(key),
          total,
          successful,
          partial,
          unsuccessful,
          successRate: total > 0 ? (successful / total) * 100 : 0,
          averageImpact: total > 0 ? impactTotal / total : 0,
        };
      })
      .sort((a, b) => a.key.localeCompare(b.key));
  }, [filteredOutcomes]);

  const total = filteredOutcomes.length;

  const successful = filteredOutcomes.filter(
    (item) => item.outcome === "Successful"
  ).length;

  const successRate =
    total > 0 ? (successful / total) * 100 : 0;

  const averageImpact =
    total > 0
      ? filteredOutcomes.reduce(
          (sum, item) => sum + item.impactScore,
          0
        ) / total
      : 0;

  const bestMonth = monthlyTrends.length
    ? [...monthlyTrends].sort(
        (a, b) => b.successRate - a.successRate
      )[0]
    : undefined;

  const latestMonth = monthlyTrends.length
    ? monthlyTrends[monthlyTrends.length - 1]
    : undefined;

  const maximumMonthlyCount = Math.max(
    1,
    ...monthlyTrends.map((item) => item.total)
  );

  function exportCsv() {
    if (filteredOutcomes.length === 0) {
      alert("There are no matching outcome records to export.");
      return;
    }

    const header = [
      "Month",
      "Total Outcomes",
      "Successful",
      "Partially Successful",
      "Unsuccessful",
      "Success Rate",
      "Average Impact",
    ];

    const rows = monthlyTrends.map((item) => [
      item.label,
      item.total,
      item.successful,
      item.partial,
      item.unsuccessful,
      `${item.successRate.toFixed(1)}%`,
      item.averageImpact.toFixed(1),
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
    link.download = "interior-ai-outcome-monthly-trends.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>
        Decision Action Outcome Trends
      </h2>

      <p style={styles.description}>
        Monitor monthly action outcomes, success rates, and impact
        scores to understand how your decision results change over time.
      </p>

      <div style={styles.buttonRow}>
        <button
          type="button"
          style={styles.secondaryButton}
          onClick={() => setRefreshVersion((value) => value + 1)}
        >
          Refresh Trends
        </button>

        <button
          type="button"
          style={styles.primaryButton}
          onClick={exportCsv}
        >
          Export Monthly CSV
        </button>
      </div>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Trend Filters</h3>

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
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="3">Last 3 months</option>
            <option value="6">Last 6 months</option>
            <option value="12">Last 12 months</option>
            <option value="All">All available months</option>
          </select>

          <select
            style={styles.input}
            value={outcomeFilter}
            onChange={(event) =>
              setOutcomeFilter(event.target.value)
            }
          >
            <option value="All">All outcomes</option>
            <option value="Successful">Successful</option>
            <option value="Partially Successful">
              Partially Successful
            </option>
            <option value="Unsuccessful">Unsuccessful</option>
          </select>
        </div>

        <p style={styles.muted}>
          Showing {total} matching records across{" "}
          {monthlyTrends.length} months.
        </p>
      </section>

      <div style={styles.summaryGrid}>
        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Filtered Outcomes</div>
          <div style={styles.summaryValue}>{total}</div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Successful Outcomes</div>
          <div style={styles.summaryValue}>{successful}</div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Success Rate</div>
          <div style={styles.summaryValue}>
            {successRate.toFixed(1)}%
          </div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Average Impact</div>
          <div style={styles.summaryValue}>
            {averageImpact.toFixed(1)}/5
          </div>
        </div>
      </div>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>
          Monthly Outcome Volume
        </h3>

        {monthlyTrends.length === 0 ? (
          <div style={styles.empty}>
            No monthly trend data is available for these filters.
            Record outcomes in the Day 120 tracker first.
          </div>
        ) : (
          monthlyTrends.map((month) => (
            <div key={month.key} style={styles.chartRow}>
              <span>{month.label}</span>

              <div style={styles.barTrack}>
                <div
                  style={{
                    height: "100%",
                    width: `${
                      (month.successful / maximumMonthlyCount) * 100
                    }%`,
                    background: "#16a34a",
                  }}
                />
                <div
                  style={{
                    height: "100%",
                    width: `${
                      (month.partial / maximumMonthlyCount) * 100
                    }%`,
                    background: "#d97706",
                  }}
                />
                <div
                  style={{
                    height: "100%",
                    width: `${
                      (month.unsuccessful / maximumMonthlyCount) * 100
                    }%`,
                    background: "#e11d48",
                  }}
                />
              </div>

              <strong>{month.total}</strong>
            </div>
          ))
        )}

        <p style={styles.muted}>
          <span style={{ color: "#16a34a" }}>■ Successful</span>
          {" · "}
          <span style={{ color: "#d97706" }}>■ Partially successful</span>
          {" · "}
          <span style={{ color: "#e11d48" }}>■ Unsuccessful</span>
        </p>
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>
          Monthly Success Rate
        </h3>

        {monthlyTrends.length === 0 ? (
          <div style={styles.empty}>No success-rate data available.</div>
        ) : (
          monthlyTrends.map((month) => (
            <div key={month.key} style={styles.chartRow}>
              <span>{month.label}</span>

              <div style={styles.barTrack}>
                <div
                  style={{
                    height: "100%",
                    width: `${month.successRate}%`,
                    background: "#2563eb",
                    borderRadius: "20px",
                  }}
                />
              </div>

              <strong>{month.successRate.toFixed(0)}%</strong>
            </div>
          ))
        )}

        <p style={styles.muted}>
          Success rate = Successful outcomes divided by all matching
          outcomes recorded during that month.
        </p>
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>
          Monthly Average Impact Score
        </h3>

        {monthlyTrends.length === 0 ? (
          <div style={styles.empty}>No impact data available.</div>
        ) : (
          monthlyTrends.map((month) => (
            <div key={month.key} style={styles.chartRow}>
              <span>{month.label}</span>

              <div style={styles.barTrack}>
                <div
                  style={{
                    height: "100%",
                    width: `${(month.averageImpact / 5) * 100}%`,
                    background: "#7c3aed",
                    borderRadius: "20px",
                  }}
                />
              </div>

              <strong>{month.averageImpact.toFixed(1)}</strong>
            </div>
          ))
        )}

        <p style={styles.muted}>
          Impact scores range from 1 (very low) to 5 (very high).
        </p>
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Trend Highlights</h3>

        {!bestMonth || !latestMonth ? (
          <div style={styles.empty}>
            Save some outcome records to see trend highlights.
          </div>
        ) : (
          <div style={styles.summaryGrid}>
            <div style={styles.summaryCard}>
              <div style={styles.summaryLabel}>
                Highest Success Rate
              </div>
              <div style={styles.summaryValue}>
                {bestMonth.successRate.toFixed(1)}%
              </div>
              <p style={styles.muted}>{bestMonth.label}</p>
            </div>

            <div style={styles.summaryCard}>
              <div style={styles.summaryLabel}>
                Latest Recorded Month
              </div>
              <div style={styles.summaryValue}>
                {latestMonth.total}
              </div>
              <p style={styles.muted}>{latestMonth.label} outcomes</p>
            </div>

            <div style={styles.summaryCard}>
              <div style={styles.summaryLabel}>
                Latest Monthly Impact
              </div>
              <div style={styles.summaryValue}>
                {latestMonth.averageImpact.toFixed(1)}/5
              </div>
              <p style={styles.muted}>{latestMonth.label}</p>
            </div>
          </div>
        )}
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Monthly Trend Details</h3>

        {monthlyTrends.length === 0 ? (
          <div style={styles.empty}>No monthly details available.</div>
        ) : (
          monthlyTrends.map((month) => (
            <article key={month.key} style={styles.record}>
              <h4 style={{ margin: "0 0 12px", fontSize: "15px" }}>
                {month.label}
              </h4>

              <div style={styles.muted}>
                Total outcomes: <strong>{month.total}</strong>
              </div>

              <div style={styles.muted}>
                Successful: <strong>{month.successful}</strong>
                {" · "}
                Partially successful: <strong>{month.partial}</strong>
                {" · "}
                Unsuccessful: <strong>{month.unsuccessful}</strong>
              </div>

              <div style={styles.muted}>
                Success rate:{" "}
                <strong>{month.successRate.toFixed(1)}%</strong>
                {" · "}
                Average impact:{" "}
                <strong>{month.averageImpact.toFixed(1)}/5</strong>
              </div>
            </article>
          ))
        )}
      </section>

      <section style={styles.section}>
        <h3 style={styles.sectionTitle}>Recent Outcome Records</h3>

        {filteredOutcomes.length === 0 ? (
          <div style={styles.empty}>
            No outcome records match the selected filters.
          </div>
        ) : (
          [...filteredOutcomes]
            .sort(
              (a, b) =>
                new Date(b.recordedAt).getTime() -
                new Date(a.recordedAt).getTime()
            )
            .slice(0, 10)
            .map((item) => (
              <article key={item.id} style={styles.record}>
                <strong>{item.actionTitle}</strong>

                <p style={styles.muted}>
                  Outcome: {item.outcome}
                  {" · "}
                  Impact: {item.impactScore}/5
                </p>

                <p style={styles.muted}>
                  Recorded: {formatDate(item.recordedAt)}
                </p>

                {item.notes && (
                  <p style={styles.muted}>{item.notes}</p>
                )}
              </article>
            ))
        )}
      </section>

      <p style={styles.muted}>
        This dashboard reads the Day 120 outcome records from
        localStorage. Monthly grouping uses the browser's local
        calendar month and the record's recordedAt date. Filtering
        by outcome also affects the monthly calculations.
      </p>
    </div>
  );
}

export default FurnitureRoomAssignmentDecisionActionOutcomeTrends;