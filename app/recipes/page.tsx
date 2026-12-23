import type { Metadata } from 'next';
import Link from 'next/link';
import { DeleteButton } from '@/components/DeleteButton';
import { PageShell } from '@/components/PageShell';
import { ShareButton } from '@/components/ShareButton';
import { must } from '@/lib/api';
import { date, money, packs } from '@/lib/format';
import { getLang } from '@/lib/lang';
import { getUsername, requireUser } from '@/lib/require-user';
import type { RecipeSummary } from '@/lib/types';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.recipes });

export default async function RecipesPage() {
  const { db, user, upgraded } = await requireUser('/recipes');
  const { t, lang } = await getLang();
  const recipes: RecipeSummary[] = must(await db.from('recipes')
    .select('id, name, bottles, bottle_ml, currency, selling_price, updated_at').order('updated_at', { ascending: false }));
  const username = upgraded ? await getUsername(db, user.id) : null;
  return (
    <PageShell eyebrow={t.recipes.eyebrow} title={t.recipes.title}>
      {recipes.length === 0 ? <p className="hint">{t.recipes.empty}</p> : (
        <ul className="cards">
          {recipes.map((r) => (
            <li key={r.id}>
              <a href={`/?recipe=${r.id}`} className="card-main">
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
      <div className="actions"><Link href="/#inputs" className="btn primary">{t.recipes.open}</Link></div>
    </PageShell>
  );
}
