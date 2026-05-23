import type { ReactNode } from "react";
import { fallbackT } from "../../app-constants";
import type { Translator } from "../../i18n";
import { displayTagValues, formatTraceValue } from "../../utils/display";

export function SystemDetails({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="system-details">
      <summary>{title}</summary>
      {children}
    </details>
  );
}

function TagGroup({ label, values, emptyLabel }: { label: string; values: string[]; emptyLabel: string }) {
  const displayValues = displayTagValues(values);
  return (
    <div className="trace-chip-group">
      <span>{label}</span>
      <div className="tag-strip">
        {displayValues.length > 0 ? displayValues.map((value) => <span key={value}>{value}</span>) : <span className="muted-tag">{emptyLabel}</span>}
      </div>
    </div>
  );
}

export function ArtifactTracePanel({
  title,
  rows,
  chips,
  sourceExcerpt,
  t = fallbackT
}: {
  title: string;
  rows: Array<{ label: string; value?: string | number | null }>;
  chips?: Array<{ label: string; values: string[] }>;
  sourceExcerpt?: string;
  t?: Translator;
}) {
  return (
    <section className="trace-panel" aria-label={title}>
      <div className="section-head-row">
        <div>
          <span className="type-pill type-decision">Trace</span>
          <h3>{title}</h3>
        </div>
      </div>
      <div className="trace-grid">
        {rows.map((row) => (
          <div className="trace-row" key={row.label}>
            <span>{row.label}</span>
            <strong>{formatTraceValue(row.value)}</strong>
          </div>
        ))}
      </div>
      {chips?.length ? (
        <div className="trace-chip-groups">
          {chips.map((group) => (
            <TagGroup label={group.label} values={group.values} emptyLabel={t("common.none")} key={group.label} />
          ))}
        </div>
      ) : null}
      {sourceExcerpt ? (
        <div className="trace-source-excerpt">
          <span>{t("common.sourceExcerpt")}</span>
          <p>{sourceExcerpt}</p>
        </div>
      ) : null}
    </section>
  );
}
