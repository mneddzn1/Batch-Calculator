import { must } from '@/lib/input/api';
import { date } from '@/lib/output/format';
import { getLang } from '@/lib/output/lang';
import { noteTitle, soldText } from '@/lib/output/note-title';
import type { PriceAlert } from '@/lib/core/price-alerts';
import { getUsername, requireUser } from '@/lib/input/require-user';
import type { Notification } from '@/lib/core/types';
import { DeleteButton } from './DeleteButton';
import { FastLink } from './FastLink';
import { MarkRead, PriceDetails, ShareActions } from './NotificationCards';
import { PageShell } from './PageShell';

/** The messages page and the notifications page: the same list, with different news in it. */
export async function Inbox({ kind }: { kind: 'messages' | 'notifications' }) {
  const mail = kind === 'messages';
  const { upgraded, data } = await requireUser(`/${kind}`, (db, userId) => Promise.all([
    db.from('notifications').select('*').in('type', mail ? ['share'] : ['price', 'sold']).order('created_at', { ascending: false }).limit(100),
    mail ? db.from('recipe_shares').select('id, sender_id, saved_recipe_id') : null,
    mail ? db.from('user_blocks').select('blocked_id') : null,
    mail ? getUsername(db, userId) : null,
  ]));
  const { t, lang } = await getLang();
  const n = t.notes;
  const head = { eyebrow: mail ? n.msgEyebrow : n.eyebrow, title: mail ? n.msgTitle : n.title };
  if (!upgraded) return <PageShell {...head}><p className="hint">{t.notUpgraded}</p></PageShell>;

  const notes: Notification[] = must(data[0]);
  const shares = new Map((data[1] ? must(data[1]) : []).map((s) => [s.id as string, s]));
  const blocked = new Set((data[2]?.data ?? []).map((b) => b.blocked_id as string));
  const canBlock = (id: string) => { const sender = shares.get(id)?.sender_id; return Boolean(sender) && !blocked.has(sender); };
  const username = data[3];

  return (
    <PageShell {...head}>
      <MarkRead kind={kind} />
      {mail && !username && <p className="hint">{t.account.need} <FastLink href="/account" className="text-link">{t.account.choose}</FastLink></p>}
      {notes.length === 0 && <p className="hint">{mail ? n.msgEmpty : n.empty}</p>}
      <ul className="cards">
        {notes.map((note) => (
          <li key={note.id} className={note.read_at ? '' : 'unread'}>
            <div className="card-main">
              <small>{date(note.created_at, lang)}{!note.read_at && <span className="new">{n.isNew}</span>}</small>
              <b className="serif">{noteTitle(note, lang)}</b>
              {mail && note.data.note ? <p className="quote" dir="auto">{String(note.data.note)}</p> : null}
              {note.type === 'share' && note.share_id && (
                <ShareActions shareId={note.share_id} savedId={shares.get(note.share_id)?.saved_recipe_id ?? null}
                  from={String(note.data.from)} canBlock={canBlock(note.share_id)} />
              )}
              {note.type === 'price' && <PriceDetails id={note.id} alert={note.data as PriceAlert} />}
              {note.type === 'sold' && <small>{soldText(note.data, lang)}</small>}
            </div>
            <DeleteButton path={`/api/notifications/${note.id}`} label={noteTitle(note, lang)} />
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
