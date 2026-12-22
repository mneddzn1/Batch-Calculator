import type { Metadata } from 'next';
import Link from 'next/link';
import { DeleteButton } from '@/components/DeleteButton';
import { PageShell } from '@/components/PageShell';
import { must } from '@/lib/api';
import { date, fmt, money } from '@/lib/format';
import { requireUser } from '@/lib/require-user';
import type { RecipeSummary } from '@/lib/types';

export const metadata: Metadata = { title: 'Recipes' };

export default async function RecipesPage() {
  const { db } = await requireUser('/recipes');
  const recipes: RecipeSummary[] = must(await db.from('recipes')
    .select('id, name, bottles, bottle_ml, currency, selling_price, updated_at').order('updated_at', { ascending: false }));
  return (
    <PageShell eyebrow="Your recipes" title="Every blend," accent="saved.">
      {recipes.length === 0 ? (
        <p className="hint">No recipes yet. Fill in the calculator, then press &quot;Save recipe&quot;.</p>
      ) : (
        <ul className="cards">
          {recipes.map((r) => (
            <li key={r.id}>
              <a href={`/?recipe=${r.id}`} className="card-main">
                <b className="serif">{r.name}</b>
                <small>{fmt(r.bottles)} × {fmt(r.bottle_ml)} ml{r.selling_price !== null && ` · sells at ${money(r.selling_price, r.currency)}`}</small>
                <small>Updated {date(r.updated_at)}</small>
              </a>
              <DeleteButton path={`/api/recipes/${r.id}`} label={r.name} />
            </li>
          ))}
        </ul>
      )}
      <div className="actions"><Link href="/#inputs" className="btn primary">Open calculator</Link></div>
    </PageShell>
  );
}
