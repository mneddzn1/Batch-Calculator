import type { Metadata } from 'next';
import { DeleteButton } from '@/components/DeleteButton';
import { FastLink } from '@/components/FastLink';
import { PageShell } from '@/components/PageShell';
import { ShareButton } from '@/components/ShareButton';
import { must } from '@/lib/input/api';
import { date, money, packs } from '@/lib/output/format';
import { getLang } from '@/lib/output/lang';
import { getUsername, requireUser } from '@/lib/input/require-user';
import type { RecipeSummary } from '@/lib/core/types';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.recipes });

export default async function RecipesPage() {
  const { upgraded, data } = await requireUser('/recipes', (db, userId, ready) => Promise.all([
    db.from('recipes').select('id, name, bottles, bottle_ml, currency, selling_price, updated_at').order('updated_at', { ascending: false }),
    ready ? getUsername(db, userId) : null,
  ]));
  const { t, lang } = await getLang();
  const recipes: RecipeSummary[] = must(data[0]);
  const username = data[1];
  return (
    <PageShell eyebrow={t.recipes.eyebrow} title={t.recipes.title}>
      {recipes.length === 0 ? <p className="hint">{t.recipes.empty}</p> : (
        <ul className="cards">
          {recipes.map((r) => (
            <li key={r.id}>
              <a href={`/calculator?recipe=${r.id}`} className="card-main">
                <b className="serif">{r.name}</b>
                <small>{packs(r.bottles, r.bottle_ml, 'ml', lang)}{r.selling_price !== null && ` · ${t.recipes.sells(money(r.selling_price, r.currency, lang))}`}</small>
                <small>{t.recipes.updated(date(r.updated_at, lang))}</small>
              </a>
              {upgraded && <ShareButton recipeId={r.id} name={r.name} hasUsername={Boolean(username)} />}
              <DeleteButton path={`/api/recipes/${r.id}`} label={r.name} />
            </li>
          ))}
        </ul>
      )}
      <div className="actions"><FastLink href="/calculator" className="btn primary">{t.recipes.open}</FastLink></div>
    </PageShell>
  );
}
