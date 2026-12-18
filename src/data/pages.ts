/** DRAFT copy for the top of each page. Replace any line freely. */
export interface PageCopy {
  title: string;
  headline: string;
  summary: string;
}

const define = <T extends Record<string, PageCopy>>(pages: T) => pages;

export const pages = define({
  home: {
    title: 'AURALISS',
    headline: 'From factory floor to final decision',
    summary:
      'We automate factories and build digital twins of the machines inside them.',
  },
  services: {
    title: 'Services',
    headline: 'One factory, two ways to improve it',
    summary: 'Automate the work on the floor, or copy the floor into software and test your changes there first.',
  },
  factoryAutomation: {
    title: 'Factory Automation',
    headline: 'Every station, working as one line',
    summary: 'We connect your machines, robots and controls so that work moves from one station to the next without waiting.',
  },
  digitalTwin: {
    title: 'Digital Twin',
    headline: 'Try it on the twin before the machine',
    summary: 'A digital twin is a working copy of your equipment in software. Change it, break it and learn from it safely.',
  },
  products: {
    title: 'Products',
    headline: 'Two minds on your floor',
    summary: 'Two robots, made to work as a pair. One is built for the machines, the other for the overview.',
  },
  ayam: {
    title: 'Ayam',
    headline: 'Ayam',
    summary: 'AI Super Engineer. He walks the floor, looks closely, and does not stop at the first answer.',
  },
  zyren: {
    title: 'Zyren',
    headline: 'Zyren',
    summary: 'Super Admin. She hovers above the detail, keeps the whole floor in view, and helps you decide.',
  },
  agents: {
    title: 'Agents',
    headline: 'Two agents for the work behind the work',
    summary: 'Software that works at your side. One builds the tools you describe. The other listens to everything and tells you what changed.',
  },
  research: {
    title: 'Research',
    headline: 'Questions we are working on',
    summary: 'What we are studying, and what we learn from it.',
  },
  blog: {
    title: 'Blog',
    headline: 'Notes from the work',
    summary: 'Short, plain articles about automation, digital twins and the people who use them.',
  },
  contact: {
    title: 'Contact',
    headline: 'Tell us what your factory needs',
    summary: 'Describe the line, the machine or the problem. We will start from there.',
  },
  notFound: {
    title: 'Page not found',
    headline: 'This page is not here',
    summary: 'The address may have changed. Start again from the home page.',
  },
});
