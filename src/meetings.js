import recording from './data/launch-recording.json';

export const launch = {
  id: 'launch-review',
  title: 'Product launch review',
  date: 'May 11, 2026',
  group: 'Product',
  kind: 'Fictional demo',
  ...recording,
  audio: `${import.meta.env.BASE_URL}media/launch-review.mp3`,
  recap: {
    executive: {
      summary: 'The team approved a 10% rollout of the new onboarding on Tuesday. Expansion depends on two days of at least 90% onboarding completion, with a go/no-go review on Thursday.',
      context: 'Pilot completion is at 88%. The mobile invite fix is planned for Monday at noon, and the team agreed to keep the old onboarding available for rollback through Thursday.',
    },
    product: {
      summary: 'The workspace invite step on mobile is the main onboarding drop-off. The team will ship the fix Monday, monitor invite errors during the Tuesday pilot, and assess whether self-serve teams should join the next cohort.',
      context: 'Track completion, invite error rate, and cohort size. Pause if invite errors exceed 2% for 30 minutes.',
    },
    decisions: [
      { title: 'Start with a 10% rollout', detail: 'Open the new onboarding to 10% of new workspaces on Tuesday.', source: 't4' },
      { title: 'Gate expansion on completion', detail: 'Reach 90% onboarding completion on two consecutive days before expanding.', source: 't4' },
      { title: 'Keep a rollback path open', detail: 'Retain the old onboarding behind a feature flag through Thursday.', source: 't8' },
    ],
    actions: [
      { title: 'Ship the mobile invite fix', detail: 'Add invite errors to the rollout dashboard.', owner: 'Leo Park', due: 'Mon, noon', source: 't5' },
      { title: 'Run the go/no-go review', detail: 'Review onboarding completion, invite errors, and the number of new workspaces in the cohort.', owner: 'Nora Ellis', due: 'Thu', source: 't6' },
      { title: 'Update the on-call runbook', detail: 'Add the 2% invite-error pause threshold.', owner: 'Priya Shah', due: 'Before Tue', source: 't7' },
      { title: 'Send the pilot customer note', detail: 'Hold the broader announcement.', owner: 'Priya Shah', due: 'After Tue check', source: 't10' },
    ],
  },
  highlights: [
    { source: 't4', title: 'The rollout gate' },
    { source: 't7', title: 'When to pause the rollout' },
    { source: 't9', title: 'The next cohort question' },
  ],
};

export const research = {
  id: 'design-handoff',
  title: 'Design handoff',
  date: 'May 8, 2026',
  group: 'Design',
  kind: 'Fictional demo',
  duration: 165,
  turns: [
    { id: 't1', speaker: 'Sam Rivera', start: 0, end: 12, text: 'We are handing off the empty state for the integration settings page. It needs to work with zero connections and when a connection has expired.' },
    { id: 't2', speaker: 'Avery Cole', start: 28, end: 41, text: 'Decision: use one primary button for setup. Keep the integration health details in the connection list once a provider has been linked.' },
    { id: 't3', speaker: 'Sam Rivera', start: 62, end: 75, text: 'I will add the expired-connection variant and keyboard focus states to the handoff by Friday.' },
    { id: 't4', speaker: 'June Brooks', start: 105, end: 115, text: 'Can we also test with a narrow window and a longer provider name? I will add both cases to the QA notes.' },
    { id: 't5', speaker: 'Avery Cole', start: 154, end: 165, text: 'Open question: should the settings page offer a reconnect shortcut after a token expires? We can revisit after the first support feedback.' },
  ],
};

export const corpus = {
  id: 'icsi-bmr019',
  title: 'Speech recognition research',
  group: 'Research archive',
  kind: 'ICSI Meeting Corpus',
  duration: 3586.171,
  speakerCount: 9,
  turns: null,
  recap: {
    executive: {
      summary: 'The group discusses how microphone placement, recording conditions, and overlapping speech affect recognition and transcription.',
      context: 'The conversation compares meeting-room recordings with studio speech and considers whether recording conditions explain some of the differences.',
    },
    product: {
      summary: 'Researchers discuss adapting speech models to room acoustics and comparing close and far microphone inputs. The transcript also captures how a mixed channel makes overlap harder to transcribe.',
      context: 'The discussion points to concrete evaluation variables such as microphone distance, room noise, and channel separation.',
    },
    decisions: [],
    actions: [],
    evidence: [
      { title: 'Adapt models to the room', detail: 'A speaker discusses accounting for room acoustics and far-field microphone noise.', source: 't382' },
      { title: 'Inspect far-microphone speech', detail: 'A speaker proposes looking at large-vocabulary speech from a far microphone.', source: 't529' },
      { title: 'Overlaps on a mixed channel', detail: 'A transcriber describes the disadvantage of working from a single mixed channel.', source: 't1039' },
    ],
  },
  highlights: [
    { source: 't240', title: 'Meeting-room and studio audio' },
    { source: 't382', title: 'Room acoustics' },
    { source: 't1039', title: 'Transcribing overlapping speech' },
  ],
  credit: 'https://groups.inf.ed.ac.uk/ami/icsi/download/',
};

export const seeded = [launch, research, corpus];

export async function loadCorpus(signal) {
  const response = await fetch(`${import.meta.env.BASE_URL}media/icsi-bmr019.json`, { signal });
  if (!response.ok) throw new Error('Transcript request failed');
  const rows = await response.json();
  if (!Array.isArray(rows) || !rows.length) throw new Error('Invalid transcript');
  return rows.map(([id, speaker, start, end, text]) => ({ id, speaker, start, end, text }));
}
