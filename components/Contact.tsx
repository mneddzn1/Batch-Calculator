'use client';

import { useActionState, useState } from 'react';
import { subscribe } from '@/app/newsletter/actions';
import { CONTACT, SOCIAL } from '@/lib/contact';
import { Heading } from './Heading';
import { useI18n } from './I18n';
import { Pour } from './Pour';
import { Wordmark } from './Wordmark';

/** Section 4: newsletter, social media and support. The contact details are demo ones, from lib/contact.ts. */
export function Contact() {
  const { t } = useI18n();
  const c = t.contact;
  const [state, submit, pending] = useActionState(subscribe, {});
  const [soon, setSoon] = useState('');
  return (
    <footer className="contact sec" id="contact">
      <Pour />
      <div className="wrap">
        <div className="contact-news">
          <span className="mono eyebrow">{c.eyebrow}</span>
          <Heading parts={c.title} />
          <p className="contact-text">{c.text}</p>
          {state.done ? <p className="joined" role="status">{c.done}</p> : (
            <form action={submit} noValidate>
              <label htmlFor="news-email">{c.email}</label>
              <div className="join">
                <input id="news-email" name="email" type="email" inputMode="email" dir="ltr" autoComplete="email" required maxLength={254}
                  placeholder="name@example.com" defaultValue={state.email} aria-invalid={Boolean(state.error)} aria-describedby="news-error" />
                <button type="submit" disabled={pending}>{pending ? c.wait : c.join}</button>
              </div>
              <div className="trap" aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off" aria-label="Leave this empty" /></div>
              <p className="error" id="news-error" role="alert">{state.error}</p>
            </form>
          )}
        </div>
        <div className="contact-details">
          <div><h3>{c.call}</h3><p className="serif phone" dir="ltr">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 9.500C2.500 3.200 21.500 3.200 21.500 9.500V11H16.500V8.600H7.500V11H2.500ZM8 8.600V11.200L4.500 15.500V20H19.500V15.500L16 11.200V8.600" /><circle cx="12" cy="15" r="2.300" /></svg>
            {CONTACT.phone}</p></div>
          <div><h3>{c.write}</h3><p className="serif" dir="ltr">{CONTACT.email}</p></div>
          <div>
            <h3>{c.follow}</h3>
            <ul className="social">
              {SOCIAL.map(({ name, logo }) => (
                <li key={name}><button type="button" onClick={() => setSoon(name)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={logo} /></svg><span dir="ltr">{name}</span></button></li>
              ))}
            </ul>
            <p className="soon" role="status">{soon && c.soon(soon)}</p>
          </div>
        </div>
        <div className="contact-end">
          <span>{c.made}</span>
          <a href="#inputs">{c.back}</a>
        </div>
      </div>
      <Wordmark faint />
    </footer>
  );
}
