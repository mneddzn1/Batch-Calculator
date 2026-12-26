import { CONTACT } from './contact.ts';
import type { Policy } from './privacy.ts';
import { TERMS_AR } from './terms.ar.ts';

/** The terms of use. People agree to them when they create an account, so change the date with every change. */
const TERMS_EN: Policy = {
  updated: 'Last updated: 26 December 2026',
  title: ['The rules, ', 'kept short.'],
  intro: 'BATCH is a free calculator for people who make drinks in small batches. These are the terms for using it. By creating an account, you agree to them.',
  parts: [
    { title: 'The numbers', text: [
      'BATCH works out amounts, costs, prices and profit from what you type in. Prices marked "estimated" and all numbers in the example are rough guesses, and exchange rates can be more than a day old. Check the numbers that matter before you buy, sell or set a price.',
      'BATCH does not give financial, tax or food safety advice. What you make and sell is your decision. It is up to you to make it safely and to follow the law where you sell it.',
    ] },
    { title: 'Your account', text: [
      'Use an email address that belongs to you, and keep your password to yourself. If you think someone else got in, change it right away. That also logs out every other device.',
      'BATCH is not meant for children under 13. If you are under 18, ask a parent before you create an account.',
    ] },
    { title: 'What is not allowed', text: [
      'Do not send spam, insults, threats or anything illegal, and do not pretend to be someone else. If someone bothers you with messages, you can block them.',
      'Do not try to break in, reach other people\'s data, get around the limits or overload the site.',
      'We can delete anything that breaks these rules, and suspend or close the account behind it.',
    ] },
    { title: 'What you save and share', text: [
      'Your recipes and numbers stay yours. You only allow us to store them and to show them to you and to the people you share them with, so that BATCH can work.',
      'When you share a recipe, the other person gets a copy and keeps it, even if you delete yours. Only share what you have the right to share.',
    ] },
    { title: 'Free, and without a guarantee', text: [
      'BATCH is free. It can change, be offline for a while, or stop for good. We recommend that you download a copy of your data from the Account page now and then.',
      'As far as the law allows, we are not responsible for a loss caused by a wrong number, lost data or the site being offline. Nothing here takes away rights that the law gives you.',
    ] },
    { title: 'Who owns BATCH', text: [
      'The name, logo, design, texts and code of BATCH belong to its owner. Do not copy or sell them without permission. The names and logos of other companies belong to those companies.',
    ] },
    { title: 'Deleting your account', text: [
      'You can delete your account at any time on the Account page. The privacy policy says what is deleted and what stays.',
    ] },
    { title: 'Changes and questions', text: [
      'If these terms change, we change the date at the top. If you keep using your account after that, you agree to the new version.',
      `Egyptian law applies to these terms. For any question, write to ${CONTACT.email}.`,
    ] },
  ],
};

export const TERMS = { en: TERMS_EN, ar: TERMS_AR };
