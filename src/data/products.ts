/** DRAFT copy for the Products pages. Replace any line freely. */

export const products = {
  ayam: { name: 'Ayam', role: 'AI Super Engineer', text: 'He comes when a machine sounds wrong. He walks over, gets low, and looks until he knows which part is asking for help.', href: '/products/ayam', label: 'Meet Ayam' },
  zyren: { name: 'Zyren', role: 'Super Admin', text: 'She sees every station at once. She keeps the plan in order, weighs what could be done, and tells you what she would choose.', href: '/products/zyren', label: 'Meet Zyren' },
  pairTitle: 'Same moment, two points of view',
  /** Scrolling or pointing at a line makes both robots act it out. */
  pair: [
    { task: 'A machine makes a new noise', ayam: 'Ayam looks for the part that causes it.', zyren: 'Zyren checks what it would delay.', cue: { ayam: { crouch: 1, yaw: 35, look: 'ahead', ears: 1, sit: 0, act: 'perk' }, zyren: { open: 0.25, pitch: 10, look: 'other', zoom: 1 } } },
    { task: 'An order changes', ayam: 'Ayam works out the new settings.', zyren: 'Zyren moves the plan around it.', cue: { ayam: { crouch: 0, sit: 1, yaw: 10, look: 'other', tilt: 10 }, zyren: { open: 1, pitch: 0, look: 'ahead', zoom: 0.8 } } },
    { task: 'Two repairs are due at once', ayam: 'Ayam says how long each one takes.', zyren: 'Zyren recommends which goes first.', cue: { ayam: { crouch: 0, sit: 0, yaw: -20, look: 'cursor', tilt: 0 }, zyren: { open: 0, pitch: 4, look: 'cursor', zoom: 1, act: 'nod' } } },
  ],
  call: { title: 'They work best as a pair', text: 'Tell us about your floor, and we will show you where each one helps.', label: 'Talk to us' },
};

export const ayam = {
  steps: [
    { title: 'He looks before he touches', text: 'One large lens takes in heat, wear and movement. The ears turn toward whatever the eye cannot see.', cue: { ayam: { zoom: 2.2, yaw: -30, look: 'cursor', ears: 1, sit: 0, crouch: 0, act: 'blink' } } },
    { title: 'He gets down to the problem', text: 'Four legs go where wheels stop: over cables, between machines, close to the floor.', cue: { ayam: { zoom: 1, crouch: 1, yaw: -64, look: 'ahead', sit: 0, ears: 0.2 } } },
    { title: 'Then he sits and thinks', text: 'He compares what he found with every repair he has seen, and comes back with one answer and the reason for it.', cue: { ayam: { zoom: 1, crouch: 0, sit: 1, yaw: -22, look: 'cursor', tilt: -9, ears: 0.8 } } },
  ],
  openTitle: 'Show him a machine, and he opens it up',
  openText: 'Point at a part to see what it is for.',
  /** The numbers match the parts in src/stage/machines/motor.ts. */
  parts: [
    { part: 1, name: 'Shaft', text: 'Carries the turning force out.' },
    { part: 2, name: 'Flange', text: 'Bolts the machine to its neighbour.' },
    { part: 3, name: 'Gears', text: 'Trade speed for strength.' },
    { part: 4, name: 'Housing', text: 'Keeps oil in and dust out.' },
    { part: 5, name: 'Rotor', text: 'Spins when the power arrives.' },
    { part: 6, name: 'Motor body', text: 'Holds the coils and sheds the heat.' },
    { part: 7, name: 'Fan', text: 'Pulls cool air across the fins.' },
  ],
  doesTitle: 'What he is good at',
  does: [
    { name: 'Finding faults', text: 'He compares what a machine does with what it should do.' },
    { name: 'Explaining repairs', text: 'One step at a time, with the right part shown.' },
    { name: 'Suggesting settings', text: 'He tries them on the twin before he suggests them.' },
    { name: 'Remembering', text: 'Every repair is kept, so the next one starts from there.' },
  ],
  call: { title: 'Ayam finds it. Zyren decides when.', text: 'Meet the other half of the pair.', label: 'Meet Zyren', href: '/products/zyren' },
};

export const zyren = {
  steps: [
    { title: 'Admin', text: 'Blades folded, everything in its place. She keeps the plan, the people and the machines in order, and notices when one of them drifts.', cue: { zyren: { open: 0, yaw: -22, pitch: 0, look: 'ahead', zoom: 1, light: 0.9 } } },
    { title: 'Advisor', text: 'When something has to change, she opens up. Each option is held beside the others, with what it would cost and what it would save.', cue: { zyren: { open: 1, yaw: 0, pitch: -3, look: 'cursor', zoom: 0.82, light: 1.2 } } },
    { title: 'Decision', text: 'Then she closes in on one of them, tells you why, and waits. Nothing moves until you say yes.', cue: { zyren: { open: 0.12, yaw: -8, pitch: 7, look: 'cursor', zoom: 1.75, light: 1.7, act: 'nod' } } },
  ],
  dayTitle: 'What she keeps an eye on',
  day: [
    { name: 'The plan', text: 'What should be running, and what is.' },
    { name: 'The people', text: 'Who is on shift, and who needs to know.' },
    { name: 'The stock', text: 'What will run out, and when.' },
    { name: 'The risks', text: 'What could stop the line this week.' },
  ],
  ruleTitle: 'Nothing happens without you',
  rule: 'Zyren explains every recommendation, and waits for a person to say yes.',
  call: { title: 'She has the overview. He has the tools.', text: 'Meet the other half of the pair.', label: 'Meet Ayam', href: '/products/ayam' },
};
