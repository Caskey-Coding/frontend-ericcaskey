import { CrossSiteLink } from './CrossSiteLink';
import { ExternalLinkIcon } from './ExternalLinkIcon';
import type { Employer } from '../lib/work';

export function TimelineItem({
  company,
  role,
  dates,
  oneLineImpact,
  href,
  metrics,
  chronology,
}: Employer) {
  const content = (
    <div className="timeline-entry">
      <div className="timeline-heading">
        <div>
          <h3 className="font-semibold">{company}</h3>
          <p className="text-sm text-muted mt-1">{role}</p>
        </div>
        {/* tabular-nums: date ranges are comparable data (v2.1 §2.2). */}
        <span className="text-sm text-muted tabular-nums">{dates}</span>
      </div>
      <div className="timeline-details">
        <p className="leading-relaxed text-sm md:text-base">{oneLineImpact}</p>
        {chronology && <p className="text-sm text-muted leading-relaxed mt-3">{chronology}</p>}
        {metrics && metrics.length > 0 && (
          <dl className="work-metrics">
            {metrics.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}:</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {href && (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
            Case study on Caskey Coding →
            <ExternalLinkIcon className="shrink-0" />
          </span>
        )}
      </div>
    </div>
  );

  return (
    <article data-employer={company}>
      {href ? (
        <CrossSiteLink
          href={href}
          rel="noopener"
          className="link-plain block transition-colors hover:[&_.font-semibold]:text-[color:var(--color-accent)] hover:[&>div]:border-[color:var(--color-border-strong)]"
        >
          {content}
          <span className="sr-only">(opens Caskey Coding)</span>
        </CrossSiteLink>
      ) : content}
    </article>
  );
}
