/**
 * DRAFT copy for the Agents page. Kiln and Murmur are software. They are not the robots Ayam and Zyren.
 * The workspace is a guided demonstration: every answer is written here in advance and uses example data.
 */
export const agents = {
  kiln: {
    name: 'Kiln', role: 'The one that builds', text: 'Describe a tool in your own words. Kiln plans it, makes it, tries it, and hands it over working.',
    steps: [
      { title: 'You say what you need', text: 'No forms and no specification. A sentence is enough, and Kiln asks when something is unclear.', cue: { kiln: { shape: 0, speed: 2.2 } } },
      { title: 'It shows you the plan', text: 'Before anything is made, you see the steps and what each one touches. Change them or stop them.', cue: { kiln: { shape: 2, speed: 1 } } },
      { title: 'Then it takes shape', text: 'Screens, checks and connections fall into place. Kiln tests its own work, and repairs what fails.', cue: { kiln: { shape: 1, speed: 1 } } },
    ],
  },
  murmur: {
    name: 'Murmur', role: 'The one that listens', text: 'Thousands of small signals pass through a factory every minute. Murmur flies with all of them, and lands where something changed.',
    steps: [
      { title: 'It hears everything at once', text: 'Readings, stops, notes and messages. On their own they are noise. Together they have a shape.', cue: { murmur: { shape: 1, focus: 0, speed: 1.1 } } },
      { title: 'It notices what is different', text: 'Not every change matters. Murmur compares today with the days before, and gathers around the one that does.', cue: { murmur: { shape: 0, focus: 1, speed: 1 } } },
      { title: 'It tells you in one sentence', text: 'What changed, since when, and where to look. The details are there when you want them.', cue: { murmur: { shape: 0, focus: 0, speed: 0.7 } } },
    ],
  },
  workspace: {
    title: 'Sit down with them',
    note: 'A guided demonstration. The answers are written in advance and use example data.',
    kiln: {
      prompt: 'What should Kiln build?',
      requests: [
        { id: 'counter', ask: 'Count the stops on line 2, with a reason for each', plan: ['Agree on the reasons', 'Draw the counter', 'Keep every tap with its time', 'Test it with ten taps'] },
        { id: 'handover', ask: 'A handover checklist for the night shift', plan: ['Collect the checks', 'Put them in walking order', 'Lock the handover until all are done', 'Test it with one missing'] },
        { id: 'warm', ask: 'Warn me when the press gets too warm', plan: ['Find the temperature reading', 'Let you set the limit', 'Choose when to warn', 'Test it above and below'] },
      ],
    },
    murmur: {
      prompt: 'What do you want to know?',
      requests: [
        { id: 'changed', ask: 'What changed today?' },
        { id: 'stopped', ask: 'Why did line 2 stop?' },
        { id: 'tomorrow', ask: 'What should I look at tomorrow?' },
      ],
    },
    reasons: ['Jam', 'No material', 'Setup', 'Other'],
    checks: ['Guards closed on stations 1 to 5', 'Scrap counted and emptied', 'Tool wear noted for the press', 'Open faults explained', 'Next order ready at station 1'],
    changed: { answer: 'Station 3 takes 4 seconds longer per part than it did this morning. It began at 10:40, right after the shift change.', more: 'Compared with the same hours on the five days before.' },
    stopped: { answer: 'It waited for material. The stop itself was short, but two small delays before it had already used up the buffer.', events: [['09:12', 'Feeder 2 slows down'], ['09:31', 'The buffer is half empty'], ['09:44', 'Line 2 stops for 6 minutes'], ['09:50', 'Material arrives, the line restarts']] },
    tomorrow: { answer: 'Three things, in this order.', items: [['The press', 'Its temperature has climbed a little every day this week.'], ['Station 3', 'It has been slower since the shift change.'], ['Feeder 2', 'It caused the only long stop today.']] },
  },
  together: {
    title: 'Better as a conversation',
    steps: [
      { who: 'Murmur', text: 'notices that station 3 slows down after every shift change.' },
      { who: 'Kiln', text: 'builds a two-minute checklist for the first part of the shift.' },
      { who: 'You', text: 'read it, change one line, and say yes. Nothing goes live before that.' },
    ],
  },
  call: { title: 'What would you ask for first?', text: 'Tell us the small job that steals an hour every week.', label: 'Talk to us' },
};
