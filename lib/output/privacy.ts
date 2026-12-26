import { CONTACT } from './contact.ts';
import { PRIVACY_AR } from './privacy.ar.ts';

/** A page of rules: the privacy policy here, and the terms of use in terms.ts. */
export type Policy = { updated: string; title: string[]; intro: string; parts: { title: string; text: string[] }[] };

/** The privacy policy. Every sentence describes what the code really does, so change both together. */
const PRIVACY_EN: Policy = {
  updated: 'Last updated: 24 December 2026',
  title: ['Your data, ', 'in plain words.'],
  intro: 'BATCH is a free calculator for people who make drinks in small batches. This page says what we keep about you, why we keep it, and how to download it or delete it.',
  parts: [
    { title: 'Without an account', text: [
      'The calculator works without an account. Your recipe stays in your own browser and is not sent to us.',
      'A recipe file you upload is read inside your browser. The file itself never reaches us.',
    ] },
    { title: 'With an account', text: [
      'We keep your email address and your username. If you use a password, we keep it in a scrambled form that nobody can read back.',
      'We keep what you save, with its dates: recipes, prices, stock, batches and sales. We also keep the recipes and messages you send and receive, your notifications and the people you block. If you join the newsletter, we keep your email address and language for it.',
    ] },
    { title: 'If you continue with Google', text: [
      'Google gives us your name, your email address, your profile picture and the ID number of your Google account. We use your email address and the ID number to create your account and log you in. Your name and picture are stored with your login, but BATCH does not show or use them.',
      'We never see your Google password. We cannot open your Gmail, Drive, contacts or anything else in your Google account.',
      'We do not sell what Google gives us, use it for ads, or pass it to anyone except the services below that run BATCH.',
    ] },
    { title: 'What we use it for', text: [
      'We use your data to run your account and the features you use, to keep BATCH safe, and to send emails about your account, such as a password reset link.',
      'The newsletter only goes to people who subscribed, and you can leave it with one press. There are no ads and no tracking, and we never sell your data.',
    ] },
    { title: 'Who can see it', text: [
      'Other users cannot see what you save. When you share a recipe, that person gets a full copy of it, with its prices, costs and selling price, plus your message and your username. Anyone can find out that a username is taken, but not whose it is.',
      'The person who runs BATCH can open the database when it is needed to fix a problem or to answer your request.',
    ] },
    { title: 'Services we use', text: [
      'Supabase keeps the database and the logins, in Frankfurt, Germany. Vercel runs the website. Google sends our emails, and handles your login if you continue with Google.',
      'Like most websites, these services may record technical details of a visit, such as your IP address, to keep things working and to stop attacks. BATCH also counts login, sign-up and email tries by IP address and email address, so nobody can guess passwords. We do not save these counts in our database.',
    ] },
    { title: 'Cookies', text: [
      'We use cookies only to log you in safely, to keep you logged in, to remember your language and your choice of light or dark mode and, for one minute, to tell you that your account was deleted. Your browser also remembers your last calculator list, until you log out or clear it. There are no advertising or tracking cookies.',
    ] },
    { title: 'Downloading and deleting your data', text: [
      `You can delete recipes, prices, stock, batches, messages and notifications yourself at any time. A recipe that someone sent you stays in our database until your account is deleted, even if you delete the message. On the Account page you can download a copy of what is saved in your account, and you can delete your whole account at once. The copy does not include recipes you sent to other people. If you cannot log in, write to ${CONTACT.email} from the email address of the account, and we do it for you within 30 days.`,
      'We keep your data until you delete it or your account is deleted. Deleting an account removes everything saved in it. If you shared a recipe, the person you sent it to keeps the copy, your message and the username you had then. Technical logs at the services we use may still mention your account for a short time, usually about a day.',
    ] },
    { title: 'Children', text: ['BATCH is not meant for children under 13.'] },
    { title: 'Changes and questions', text: [
      `If this page changes, we change the date at the top. For any question about your data, write to ${CONTACT.email}.`,
    ] },
  ],
};

export const PRIVACY = { en: PRIVACY_EN, ar: PRIVACY_AR };
