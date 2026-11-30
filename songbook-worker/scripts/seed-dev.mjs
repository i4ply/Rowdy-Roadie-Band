// Fills the isolated development database with songs that are obviously not the
// band's, so a preview page can be told apart from the live site at a glance.
//
// Uses the app's own POST /api/import, which only accepts an empty library, so
// running it twice is harmless: the second run reports that it is already full.
//
//   npm run dev        # in one terminal
//   npm run dev:seed   # in another

const base = process.env.DEV_URL ?? 'http://127.0.0.1:3003';

const songs = [
  {
    title: 'Local Test Ballad',
    artist: 'Nobody Real',
    album: null,
    key: 'G',
    bpm: 72,
    timeSignature: '6/8',
    isrc: null,
    spotifyUrl: null,
    youtubeUrl: null,
    // Deliberately long, so the note column and its wrapping can be looked at.
    notes:
      'LOCAL ONLY. 6/8 counted in 2. Gm/Bb (x10033) and Ebmaj7 (x6533x) are borrowed from G minor — keep the top G ringing.',
    lyrics: null,
    createdAt: null,
  },
  {
    title: 'Second Local Test',
    artist: 'Nobody Real',
    album: null,
    key: 'Am',
    bpm: 142,
    timeSignature: '4/4',
    isrc: null,
    spotifyUrl: null,
    youtubeUrl: null,
    notes: 'LOCAL ONLY. Capo 2, straight eighths, no shuffle.',
    lyrics: null,
    createdAt: null,
  },
  {
    title: 'Third Local Test',
    artist: 'Nobody Real',
    album: null,
    key: 'D',
    bpm: 155,
    timeSignature: '4/4',
    isrc: null,
    spotifyUrl: null,
    youtubeUrl: null,
    notes: null,
    lyrics: null,
    createdAt: null,
  },
];

const response = await fetch(`${base}/api/import`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ songs }),
});

const body = await response.json().catch(() => ({}));

if (response.status === 409) {
  console.log(
    `The development library at ${base} already has songs, so nothing was changed.\n` +
      'To start from an empty one, stop the server and delete .wrangler/dev, then start it again.',
  );
  process.exit(0);
}

if (!response.ok) {
  console.error(`Seed failed: ${response.status} ${body.error ?? ''}`);
  console.error(`Is the dev server running at ${base}? Start it with: npm run dev`);
  process.exit(1);
}

console.log(`Seeded ${songs.length} LOCAL ONLY songs at ${base}.`);
