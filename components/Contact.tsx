'use client';

import { useState } from 'react';
import { CONTACT, SOCIAL } from '@/lib/output/contact';
import { FastLink } from './FastLink';
import { Heading } from './Heading';
import { useI18n } from './I18n';
import { Newsletter } from './Newsletter';
import { Pour } from './Pour';
import { Wordmark } from './Wordmark';

/** Section 4: newsletter, social media and support. The phone number and social links are demo ones, see lib/output/contact.ts. */
export function Contact({ email, subscribed }: { email: string | null; subscribed: boolean }) {
  const { t } = useI18n();
  const c = t.contact;
  const [soon, setSoon] = useState('');
  return (
    <footer className="contact sec" id="contact">
      <Pour />
      <div className="wrap">
        <div className="contact-news">
          <span className="mono eyebrow">{c.eyebrow}</span>
          <Heading parts={c.title} />
          <p className="contact-text">{c.text}</p>
          <Newsletter email={email} subscribed={subscribed} />
        </div>
        <div className="contact-details">
          <div><h3>{c.call}</h3><p className="serif phone" dir="ltr">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.920v3a2 2 0 0 1-2.180 2 19.790 19.790 0 0 1-8.630-3.070 19.500 19.500 0 0 1-6-6 19.790 19.790 0 0 1-3.070-8.670A2 2 0 0 1 4.110 2h3a2 2 0 0 1 2 1.720 12.840 12.840 0 0 0 .7 2.810 2 2 0 0 1-.45 2.110L8.090 9.910a16 16 0 0 0 6 6l1.270-1.270a2 2 0 0 1 2.110-.45 12.840 12.840 0 0 0 2.810.7A2 2 0 0 1 22 16.920z" /></svg>
            {CONTACT.phone}</p></div>
          <div><h3>{c.write}</h3><p className="serif" dir="ltr">{CONTACT.email}</p></div>
          <div>
            <h3>{c.follow}</h3>
            <ul className="social">
              {SOCIAL.map(({ name, logo }) => (
                <li key={name}><button type="button" onClick={() => setSoon(name)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={logo} /></svg><span className="serif" dir="ltr">{name}</span></button></li>
              ))}
            </ul>
            <p className="soon" role="status">{soon && c.soon(soon)}</p>
          </div>
        </div>
        <div className="contact-end">
          <span>{c.made}</span>
          <FastLink href="/privacy">{t.privacy}</FastLink>
          <FastLink href="/terms">{t.terms}</FastLink>
          <FastLink href="/calculator">{c.back}</FastLink>
        </div>
      </div>
      <Wordmark faint />
    </footer>
  );
}
