import type { GuideSection, GuideSource, GuideTable } from '@/content/guides'
import styles from './guides.module.css'

export function GuideFacts({ table }: { table: GuideTable }) {
  return (
    <div className={`card ${styles.tableWrap}`}>
      <table className={styles.table}>
        <caption className={styles.caption}>{table.caption}</caption>
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map(([label, ...cells]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {cells.map((cell, index) => (
                <td key={table.columns[index + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function GuideBody({ sections }: { sections: GuideSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <section key={section.title} className={styles.section}>
          <h2 className={`heading ${styles.sectionTitle}`}>{section.title}</h2>
          {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {section.steps ? (
            <ol>
              {section.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          ) : null}
          {section.points ? (
            <ul>
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </>
  )
}

export function GuideSources({ title, sources }: { title: string; sources: GuideSource[] }) {
  if (sources.length === 0) return null
  return (
    <section className={styles.section}>
      <h2 className={`heading ${styles.sectionTitle}`}>{title}</h2>
      <ul>
        {sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noopener">
              {source.label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
