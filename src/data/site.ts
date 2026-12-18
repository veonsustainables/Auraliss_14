/** Names, navigation and contact details used on every page. Text marked DRAFT is ours to replace. */
export interface NavItem {
  label: string;
  href: string;
  note?: string;
  children?: NavItem[];
}

export const site = {
  name: 'AURALISS',
  /** DRAFT. Two other options: "Machines that know what comes next" and "Try it on the twin first". */
  slogan: 'From factory floor to final decision',
  /** The same slogan, broken into lines for the first screen. */
  sloganLines: ['From factory', 'floor to final', 'decision'],
  description:
    'AURALISS automates factories and builds digital twins of the machines inside them.', // DRAFT
};

export const nav: NavItem[] = [
  { label: 'Home', href: '/' },
  {
    label: 'Services',
    href: '/services',
    children: [
      { label: 'Factory Automation', href: '/services/factory-automation', note: 'Machines that run as one line' }, // DRAFT
      { label: 'Digital Twin', href: '/services/digital-twin', note: 'A working copy to test on' }, // DRAFT
    ],
  },
  {
    label: 'Products',
    href: '/products',
    children: [
      { label: 'Ayam', href: '/products/ayam', note: 'The engineer on the floor' },
      { label: 'Zyren', href: '/products/zyren', note: 'Admin, advisor, decision' },
    ],
  },
  { label: 'Agents', href: '/agents' },
  { label: 'Research', href: '/research' },
  { label: 'Blog', href: '/blog' },
  { label: 'Contact', href: '/contact' },
];

/** PLACEHOLDERS: replace the value when you have the real detail. */
export const contactDetails = [
  { label: 'Email', value: 'Placeholder: email address' },
  { label: 'Phone', value: 'Placeholder: phone number' },
  { label: 'Address', value: 'Placeholder: office address' },
];
