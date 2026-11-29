import { t } from '../i18n.js';
import { PageHero } from './PageHero.jsx';
import { PlanCard } from './plans/PlanCard.jsx';

/** The Plans tab: a summary header and one card per family member. */
export function PlanCards({ plan, lang, onShare }) {
  const totalCigarettes = plan.cards.reduce((sum, c) => sum + c.numbers.cigarettesSaved, 0);
  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'plans')}
        subtitle={plan.summary || t(lang, 'plansSub')}
        big={totalCigarettes.toFixed(1)}
        unit={`${t(lang, 'cig')} · ${t(lang, 'saved')}`}
      />
      {plan.note && (
        <p className="card !bg-[#FFF3EA] text-sm" role="status">
          {plan.note}
        </p>
      )}
      {plan.cards.map((card) => (
        <PlanCard key={card.member_id} card={card} lang={lang} onShare={onShare} />
      ))}
    </div>
  );
}
