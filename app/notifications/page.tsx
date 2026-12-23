import type { Metadata } from 'next';
import Link from 'next/link';
import { DeleteButton } from '@/components/DeleteButton';
import { MarkRead, PriceDetails, ShareActions } from '@/components/NotificationCards';
import { PageShell } from '@/components/PageShell';
import { must } from '@/lib/api';
import { date, money, percent } from '@/lib/format';
import { getLang } from '@/lib/lang';
import type { PriceAlert } from '@/lib/price-alerts';
import { getUsername, requireUser } from '@/lib/require-user';
import type { Notification } from '@/lib/types';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getLang()).t.nav.notifications });

export default async function NotificationsPage() {
  const { db, user, upgraded } = await requireUser('/notifications');
  const { t, lang } = await getLang();
  const n = t.notes;
  if (!upgraded) return <PageShell eyebrow={n.eyebrow} title={n.title}><p className="hint">{t.notUpgraded}</p></PageShell>;

  const notes: Notification[] = must(await db.from('notifications').select('*').order('created_at', { ascending: false }).limit(100));
  const shares = must(await db.from('recipe_shares').select('id, saved_recipe_id'));
  const saved = new Map(shares.map((s) => [s.id as string, s.saved_recipe_id as string | null]));
  const username = await getUsername(db, user.id);

  const title = ({ type, data }: Notification) => {
    if (type === 'share') return n.share(String(data.from), String(data.recipe));
    if (type === 'sold') return n.sold(String(data.recipe));
    const a = data as PriceAlert;
    return (a.pct > 0 ? n.up : n.down)(a.item, percent(Math.abs(a.pct), lang));
  };
  return (
    <PageShell eyebrow={n.eyebrow} title={n.title}>
      <MarkRead />
      {!username && <p className="hint">{t.account.need} <Link href="/account" className="text-link">{t.account.choose}</Link></p>}
      {notes.length === 0 && <p className="hint">{n.empty}</p>}
      <ul className="cards">
        {notes.map((note) => (
          <li key={note.id} className={note.read_at ? '' : 'unread'}>
            <div className="card-main">
              <small>{date(note.created_at, lang)}{!note.read_at && <span className="new">{n.isNew}</span>}</small>
              <b className="serif">{title(note)}</b>
              {note.type === 'share' && note.share_id && <ShareActions shareId={note.share_id} savedId={saved.get(note.share_id) ?? null} />}
              {note.type === 'price' && <PriceDetails id={note.id} alert={note.data as PriceAlert} />}
              {note.type === 'sold' && (
                <small>{(Number(note.data.profit) < 0 ? n.soldLoss : n.soldProfit)(money(Math.abs(Number(note.data.profit)), String(note.data.currency), lang))}</small>
              )}
            </div>
            <DeleteButton path={`/api/notifications/${note.id}`} label={title(note)} />
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
