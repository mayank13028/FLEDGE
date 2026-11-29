import { BookmarkMinus } from "lucide-react";
import { Link } from "react-router-dom";
import { formatInrPaise } from "../../lib/format";
import { CompanyLogo } from "./CompanyLogo";
import { StartupCard } from "./StartupCard";
import { CategoryBadge } from "./CategoryBadge";

export function StartupIndex({ items, resume = false, onRemove, removing = false }) {
  return (
    <ul className="startup-index">
      {items.map((startup, index) => {
        if (startup.locked) {
          return <li key={startup.id} className="index-locked"><StartupCard startup={startup} /></li>;
        }
        const featured = resume && index === 0;
        const name = startup.company_name || "Startup";
        return (
          <li key={startup.id} className={featured ? "index-feature" : "index-row"}>
            <div className="index-company">
              <CompanyLogo logoUrl={startup.logo_url} name={name} />
              <div>
                <Link className="index-name" to={`/startups/${startup.id}`}>{name}</Link>
                {startup.tagline && <p>{startup.tagline}</p>}
                {onRemove && <div className="index-details">
                  <CategoryBadge category={startup.category} />
                  {startup.location && <span>{startup.location}</span>}
                  {startup.ai_evaluation?.total_score != null && <span>AI score {Math.round(startup.ai_evaluation.total_score)}/100</span>}
                </div>}
              </div>
            </div>
            <dl className="index-facts">
              <div><dt>Sector</dt><dd>{startup.sector || "—"}</dd></div>
              <div><dt>Stage</dt><dd>{startup.stage === "mvp" ? "MVP" : startup.stage || "—"}</dd></div>
              <div><dt>Funding ask</dt><dd>{startup.ask_amount != null ? formatInrPaise(startup.ask_amount) : "—"}</dd></div>
            </dl>
            {featured && <Link className="resume-link" to={`/startups/${startup.id}`}><span className="bookmark-fold" aria-hidden="true" /> Continue reading</Link>}
            {onRemove && <button type="button" className="index-remove" disabled={removing} aria-label={`Remove ${name} from saved startups`} onClick={() => onRemove(startup.id)}>
              <BookmarkMinus size={17} aria-hidden="true" /> Remove
            </button>}
          </li>
        );
      })}
    </ul>
  );
}
