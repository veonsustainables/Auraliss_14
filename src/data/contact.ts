/** DRAFT copy for the contact form. */
export const contact = {
  notice: 'This form is not connected yet. It checks your answers, but nothing is sent.',
  fields: {
    name: { label: 'Your name', error: 'Enter your name so we know who to reply to.' },
    email: { label: 'Email', error: 'Enter an email address, for example name@company.com.' },
    company: { label: 'Company', optional: 'optional' },
    topic: { label: 'What is it about?', options: ['Factory Automation', 'Digital Twin', 'Ayam', 'Zyren', 'I am not sure yet'] },
    message: { label: 'What should we know?', error: 'Describe the machine or the problem in a sentence or two.' },
  },
  send: 'Send message',
  /** Shown when every answer is complete, for as long as no email service is connected. */
  done: 'Everything is filled in correctly. Nothing was sent, because this form is not connected to an email service yet.',
  fix: 'Some answers need a change. The first one is marked below.',
};
