/**
 * Did this request start on our own site? Reading is always fine, because browsers never show the
 * answer to another site. For a change, browsers always say which site it comes from, and only ours may.
 */
export function fromOurSite(request: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
  const origin = request.headers.get('origin');
  return Boolean(origin) && URL.canParse(origin!) && new URL(origin!).host === request.headers.get('host');
}
