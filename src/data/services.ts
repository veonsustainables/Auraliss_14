/** DRAFT copy for the Services pages. Replace any line freely. */

export const services = {
  automation: {
    title: 'Factory Automation', text: 'Machines, robots and controls connected, so each station starts when the last one is ready.', href: '/services/factory-automation', label: 'See Factory Automation',
    points: ['Stations that hand work to each other', 'Robots that take the repetitive lifts', 'Clear signals when a person is needed'],
  },
  twin: {
    title: 'Digital Twin', text: 'A working copy of a machine or a whole line, kept in step with the real one.', href: '/services/digital-twin', label: 'See Digital Twin',
    points: ['Try a change before you make it', 'Find the limit without reaching it', 'Train people where nothing can break'],
  },
  firstTitle: 'Which one first?',
  first: [
    { when: 'People wait for the machine before them', start: 'Factory Automation', href: '/services/factory-automation' },
    { when: 'The same job is done by hand all day', start: 'Factory Automation', href: '/services/factory-automation' },
    { when: 'Stopping the line to try something costs too much', start: 'Digital Twin', href: '/services/digital-twin' },
    { when: 'A machine is about to be changed or replaced', start: 'Digital Twin', href: '/services/digital-twin' },
  ],
  call: { title: 'Not sure which one fits?', text: 'Describe the line. We will tell you where we would start, and why.', label: 'Talk to us' },
};

export const factory = {
  /** The order matters: each station changes the machine on the belt. */
  stations: [
    { name: 'Load', text: 'The housing is picked up and placed, always the same way round.' },
    { name: 'Shape', text: 'The bore is finished to size, and the gears slide in while it is still held.' },
    { name: 'Join', text: 'The motor body arrives from the other side. The arm brings the two together.' },
    { name: 'Check', text: 'A sheet of light passes over the part and compares it with its drawing.' },
    { name: 'Pack', text: 'The cover goes on, and the finished machine moves down the line. The next one is already on its way.' },
  ],
  connectTitle: 'What we connect',
  connect: [
    { name: 'Machines', text: 'New or old, as long as there is a safe way to read them.' },
    { name: 'Robots', text: 'Arms, conveyors and carts that hand work to each other.' },
    { name: 'Controls', text: 'The controllers and screens your team already uses.' },
    { name: 'People', text: 'Clear signals for the moments when someone needs to step in.' },
  ],
  stepsTitle: 'How a project runs',
  steps: [
    { name: 'Look', text: 'We follow one part through your line and note every stop.' },
    { name: 'Plan', text: 'We choose one station to begin with and agree how to measure it.' },
    { name: 'Build', text: 'We connect it, test it beside the running line, then switch over.' },
    { name: 'Extend', text: 'When it holds, we move to the next station.' },
  ],
  call: { title: 'Which station do you wait for most?', text: 'That is usually the right place to begin.', label: 'Talk to us' },
};

export const twin = {
  real: 'The machine',
  copy: 'Its twin',
  scanTitle: 'First, every part is measured',
  scanText: 'A sheet of light passes over the machine. Behind it stands a copy with the same shape, the same limits and the same habits.',
  pushTitle: 'Now push the copy, not the original',
  pushText: 'Raise the speed and see which one of them minds.',
  slider: 'Speed of the twin',
  /** Messages for low, high and too high. */
  messages: ['The twin is steady.', 'The twin is heating up. The original has not noticed.', 'The twin has come apart. The original is fine, and you have learned the limit.'],
  demoNote: 'A demonstration, not a reading from a real machine.',
  testTitle: 'What you can try on a twin',
  tests: [
    { name: 'A faster line', text: 'See where work piles up before it piles up on the floor.' },
    { name: 'A new part', text: 'Find out which settings have to change, and in which order.' },
    { name: 'A fault', text: 'Break something on purpose and practise the repair.' },
    { name: 'A new operator', text: 'Let people learn on a machine that cannot be damaged.' },
  ],
  call: { title: 'Which machine would you copy first?', text: 'Tell us what you would like to try on it.', label: 'Talk to us' },
};
