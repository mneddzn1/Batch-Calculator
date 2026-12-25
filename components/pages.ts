import type { Dict } from '@/lib/output/i18n';

export type Unread = { messages: number; notifications: number };
export type PageLink = { id: string; href: string; label: string; says: string; icon: string; count: number; phone: boolean };

const ICONS = {
  home: 'M4 11.500 12 4l8 7.500V20h-5.500v-6h-5v6H4Z',
  calculator: 'M6 3h12v18H6ZM9 6.500h6V10H9ZM9 13.500h.01M12 13.500h.01M15 13.500h.01M9 17.300h.01M12 17.300h.01M15 17.300h.01',
  recipes: 'M6 3h8.500L19 7.500V21H6ZM14 3v5h5M9 12.500h7M9 16.500h7',
  stock: 'm4 8 8-4.500L20 8v8.500L12 21l-8-4.500ZM4 8l8 4.500L20 8M12 12.500V21',
  prices: 'M4 4h8.500L20.500 12.500l-8 8L4 12.500ZM8.500 8.500h.01',
  history: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17ZM12 7.500V12l3.200 2',
  messages: 'M3.500 6h17v12h-17ZM4 6.500l8 6.500 8-6.500',
  notifications: 'M5 17h14l-2-3V10a5 5 0 0 0-10 0v4l-2 3Zm5 2.500a2 2 0 0 0 4 0',
  account: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.500 20.500c.6-4 3.600-6 7.500-6s6.900 2 7.500 6',
  login: 'M10.500 4H19v16h-8.500M4 12h10.500M11 8.500l3.500 3.500-3.500 3.500',
  signup: 'M10 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM3 20.500c.5-4 3.200-6 7-6 1.400 0 2.700.3 3.800.9M18 14v6M15 17h6',
};
export type IconName = keyof typeof ICONS;
export const icon = (name: IconName) => ICONS[name];

/** Every page a visitor can go to, for the dock and for the menu. Phones have room for five in the dock. */
export function pages(t: Dict, signedIn: boolean, upgraded: boolean, unread: Unread): PageLink[] {
  const page = (id: IconName, href: string, label: string, phone = false, count = 0, says = label): PageLink => ({ id, href, label, says, icon: ICONS[id], count, phone });
  const n = t.nav;
  const start = [page('home', '/', n.home, true), page('calculator', '/calculator', n.calculator, true)];
  if (!signedIn) return [...start, page('login', '/login', n.logIn, true), page('signup', '/signup', n.signUp, true)];
  return [
    ...start,
    page('recipes', '/recipes', n.recipes, !upgraded),
    ...(upgraded ? [page('stock', '/stock', n.stock, true)] : []),
    page('prices', '/prices', n.prices),
    page('history', '/history', n.history, !upgraded),
    ...(upgraded ? [
      page('messages', '/messages', n.messages, true, unread.messages, unread.messages ? n.unreadMessages(unread.messages) : n.messages),
      page('notifications', '/notifications', n.notifications, false, unread.notifications, unread.notifications ? n.unread(unread.notifications) : n.notifications),
    ] : []),
    page('account', '/account', n.account, true),
  ];
}
