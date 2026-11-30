// Setlist exports: plain text to paste and share, CSV for a spreadsheet, and a
// printable page for a music stand.

const describe = song =>
  [song.key ? `key ${song.key}` : null, song.bpm ? `${song.bpm} BPM` : null]
    .filter(Boolean)
    .join(' · ');

const today = () => new Date().toISOString().slice(0, 10);

const countLabel = total => `${total} ${total === 1 ? 'song' : 'songs'}`;

// A whole-library backup: every stored field plus the setlists, in the shape
// POST /api/import accepts, so a deleted row, a bad edit or a wiped setlist can
// all come back from one file.
export function libraryJson(songs, setlists = [], exportedAt = new Date().toISOString()) {
  return `${JSON.stringify(
    {
      format: 'rowdy-roadie-songbook-library',
      version: 2,
      exportedAt,
      count: songs.length,
      setlistCount: setlists.length,
      songs: songs.map(song => ({
        title: song.title,
        artist: song.artist,
        album: song.album ?? null,
        key: song.key ?? null,
        bpm: song.bpm ?? null,
        timeSignature: song.timeSignature ?? null,
        isrc: song.isrc ?? null,
        spotifyUrl: song.spotifyUrl ?? null,
        youtubeUrl: song.youtubeUrl ?? null,
        notes: song.notes ?? null,
        // A backup carries the band's charts, so importing one puts them back.
        lyrics: song.lyrics ?? null,
        createdAt: song.createdAt ?? null,
      })),
      // Setlist songs are named rather than numbered: ids change on a restore,
      // so an ISRC (or the title and artist) is what puts them back in place.
      setlists: setlists.map(setlist => ({
        name: setlist.name,
        songs: (setlist.songs ?? []).map(entry => {
          const song = entry.song ?? entry;
          return {
            title: song.title,
            artist: song.artist,
            isrc: song.isrc ?? null,
          };
        }),
      })),
    },
    null,
    2,
  )}\n`;
}

export function libraryFilename() {
  return `songbook-library-${today()}.json`;
}

export function setlistText(setlist) {
  const songs = setlist.songs ?? [];
  const width = String(songs.length).length;
  const lines = [setlist.name, `${countLabel(songs.length)} · exported ${today()}`, ''];

  if (songs.length === 0) {
    lines.push('This setlist is empty.');
    return `${lines.join('\n')}\n`;
  }

  songs.forEach((entry, index) => {
    const { song } = entry;
    lines.push(`${String(index + 1).padStart(width)}. ${song.title}`);
    lines.push(`   ${[song.artist, describe(song)].filter(Boolean).join(' · ')}`);
  });

  return `${lines.join('\n')}\n`;
}

const csvField = value => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export function setlistCsv(setlist) {
  const rows = [['Position', 'Title', 'Artist', 'Key', 'BPM', 'Notes']];
  (setlist.songs ?? []).forEach((entry, index) => {
    rows.push([
      index + 1,
      entry.song.title,
      entry.song.artist,
      entry.song.key ?? '',
      entry.song.bpm ?? '',
      entry.song.notes ?? '',
    ]);
  });
  // A BOM so Excel reads the file as UTF-8, and CRLF because that is what it
  // expects from a .csv.
  return `\uFEFF${rows.map(row => row.map(csvField).join(',')).join('\r\n')}\r\n`;
}

// A safe download name: "Friday Night — 2nd set" becomes "friday-night-2nd-set.txt".
export function exportFilename(name, extension) {
  const base = String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'setlist'}.${extension}`;
}

const escapeHtml = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    character =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );

// The printed layout is shared: a setlist and the whole song list differ only in
// what seeds the rows and the heading above them.
function printPage({ heading, songs, emptyMessage, artist = false, notes = false }) {
  const rows = songs
    .map(
      (song, index) => `
      <li>
        <span class="position">${index + 1}</span>
        <span class="title">${escapeHtml(song.title)}</span>
        ${artist ? `<span class="artist">${escapeHtml(song.artist ?? '')}</span>` : ''}
        <span class="key">${escapeHtml(song.key ?? '—')}</span>
        <span class="tempo">${song.bpm ?? ''}</span>
        ${notes && song.notes ? `<span class="note">${escapeHtml(song.notes)}</span>` : ''}
      </li>`,
    )
    .join('');

  const body =
    songs.length === 0
      ? `<p class="empty">${escapeHtml(emptyMessage)}</p>`
      : `<ol>${rows}\n    </ol>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(heading)}</title>
    <style>
      :root { color-scheme: light; --reading-size: 17px; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 2.25rem 1.25rem 3.5rem;
        background: #f7f6f3;
        color: #16181d;
        font: var(--reading-size)/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      }
      main { max-width: 42rem; margin: 0 auto; }
      .controls { display: flex; gap: 0.6rem; margin-bottom: 1.75rem; }
      .controls button,
      .controls a {
        padding: 0.5rem 0.9rem;
        border: 1px solid #16181d;
        border-radius: 0.45rem;
        background: #16181d;
        color: #f7f6f3;
        font: inherit;
        font-size: 0.9rem;
        font-weight: 500;
        text-decoration: none;
        cursor: pointer;
      }
      .controls a { background: transparent; color: #16181d; }
      .size-buttons { margin-left: auto; display: flex; gap: 0.35rem; }
      .size-buttons button {
        min-width: 2.5rem;
        background: transparent;
        color: #16181d;
        font-weight: 600;
      }
      .size-buttons button:disabled { opacity: 0.4; cursor: default; }
      .artist-toggle {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        margin-left: auto;
        font-size: 0.9rem;
        cursor: pointer;
      }
      .artist-toggle + .size-buttons { margin-left: 0; }
      header {
        border-bottom: 2px solid #16181d;
        padding-bottom: 0.7rem;
        margin-bottom: 0.6rem;
      }
      h1 { margin: 0 0 0.25rem; font-size: 1.6rem; letter-spacing: -0.01em; }
      .count { margin: 0; color: #5c626e; font-size: 0.9rem; }
      ol { list-style: none; margin: 0; padding: 0; }
      li {
        display: grid;
        grid-template-columns: 1.75rem minmax(0, 1fr) 3.5rem 3rem;
        gap: 0.6rem;
        align-items: baseline;
        padding: 0.55rem 0;
        border-bottom: 1px solid #dcd9d2;
      }
      li:last-child { border-bottom: 0; }
      /* The artist column is optional: unticked, the rows fall back to the same
         number, title, key, tempo layout a setlist prints. */
      [data-artist="on"] li { grid-template-columns: 1.75rem minmax(0, 1fr) minmax(0, 13rem) 3.5rem 3rem; }
      [data-artist="off"] .artist { display: none; }
      .position { color: #5c626e; font-variant-numeric: tabular-nums; }
      .title { font-weight: 600; }
      .artist { color: #5c626e; overflow-wrap: break-word; }
      .key { font-weight: 600; text-align: right; }
      .tempo {
        color: #5c626e;
        text-align: right;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      /* A setlist's notes print under their song: who is singing it, how it
         kicks off, anything worth seeing from the music stand. They sit on their
         own line so a long note never squeezes the title. */
      .note {
        grid-column: 2 / -1;
        color: #474d59;
        font-size: 0.86em;
        font-style: italic;
        line-height: 1.35;
        overflow-wrap: break-word;
      }
      li:has(.note) { row-gap: 0.12rem; }
      .empty { color: #5c626e; }
      @media (max-width: 34rem) {
        li { grid-template-columns: 1.5rem minmax(0, 1fr) 3rem 2.5rem; font-size: 0.95rem; }
        [data-artist="on"] li { grid-template-columns: 1.4rem minmax(0, 1fr) minmax(0, 7.5rem) 2.6rem 2.2rem; }
      }
      @page { margin: 12mm 13mm; }
      @media print {
        body {
          padding: 0;
          background: #fff;
          font-size: calc(var(--reading-size) * 1.1);
        }
        .controls { display: none; }
        li { padding: 0.5rem 0; break-inside: avoid; }
        header { margin-bottom: 0.5rem; }
      }
    </style>
  </head>
  <body>
    <main>
      <div class="controls">
        <button type="button" onclick="window.print()">Print</button>
        <a href="/">Back to the song list</a>
        ${artist ? '<label class="artist-toggle"><input type="checkbox" id="artist-toggle" checked /> Artist</label>' : ''}
        <span class="size-buttons">
          <button type="button" data-step="down" aria-label="Smaller text">A−</button>
          <button type="button" data-step="up" aria-label="Bigger text">A+</button>
        </span>
      </div>
      <header>
        <h1>${escapeHtml(heading)}</h1>
        <p class="count">${countLabel(songs.length)} · exported ${today()}</p>
      </header>
      ${body}
    </main>
    <script>
      (function () {
        var sizes = [14, 15, 16, 17, 19, 21, 24, 27];
        var key = 'songbook.printSize';
        var current = 3;
        var root = document.documentElement;
        function remember(size) {
          try {
            window.localStorage.setItem(key, String(size));
          } catch (error) {
            // Storage can be refused; the choice then lasts for this page only.
          }
        }
        try {
          var saved = sizes.indexOf(Number(window.localStorage.getItem(key)));
          if (saved !== -1) current = saved;
        } catch (error) {
          current = 3;
        }
        function apply() {
          root.style.setProperty('--reading-size', sizes[current] + 'px');
          remember(sizes[current]);
          document.querySelectorAll('[data-step]').forEach(function (button) {
            button.disabled =
              button.dataset.step === 'down' ? current === 0 : current === sizes.length - 1;
          });
        }
        document.addEventListener('click', function (event) {
          var button = event.target.closest('[data-step]');
          if (!button) return;
          current += button.dataset.step === 'up' ? 1 : -1;
          current = Math.max(0, Math.min(sizes.length - 1, current));
          apply();
        });

        // The artist column is remembered like the type size, and shown by
        // default: checking a chord chart is the usual reason to print.
        var artistKey = 'songbook.printArtist';
        var artistToggle = document.getElementById('artist-toggle');
        function applyArtist(on) {
          root.dataset.artist = on ? 'on' : 'off';
          if (artistToggle) artistToggle.checked = on;
          try {
            window.localStorage.setItem(artistKey, on ? 'on' : 'off');
          } catch (error) {
            // Storage can be refused; the choice then lasts for this page only.
          }
        }
        if (artistToggle) {
          var savedArtist = null;
          try {
            savedArtist = window.localStorage.getItem(artistKey);
          } catch (error) {
            savedArtist = null;
          }
          applyArtist(savedArtist === null ? true : savedArtist === 'on');
          artistToggle.addEventListener('change', function () {
            applyArtist(artistToggle.checked);
          });
        }

        apply();
      })();
    </script>
  </body>
</html>
`;
}

export function setlistPrintPage(setlist) {
  return printPage({
    heading: setlist.name,
    songs: (setlist.songs ?? []).map(entry => entry.song),
    emptyMessage: 'This setlist is empty.',
    // What the band wrote on each song prints with it; the whole-library page
    // stays number, title, artist, key, tempo.
    notes: true,
  });
}

// The whole library on one page, A to Z, so the band can print the list without
// building a setlist and adding every song first.
export function libraryPrintPage(songs, heading = 'The Rowdy Roadie Band Song List') {
  const sorted = [...songs].sort((a, b) =>
    String(a.title).localeCompare(String(b.title), undefined, { sensitivity: 'base', numeric: true }),
  );
  return printPage({
    heading,
    songs: sorted,
    emptyMessage: 'No songs in the list yet.',
    artist: true,
  });
}

// One song's chart on its own page, for a music stand. The band writes the
// lyrics with the chords on the lines above them, so the block is monospaced
// and its spacing is kept exactly — the spaces are the layout, and reflowing
// them would drop every chord off the word it belongs to. The type size is
// remembered separately from the song list, because a chart needs smaller type
// than a list of titles.
export function songChartPage(song) {
  const meta = [
    song.artist || null,
    song.key ? `Key ${song.key}` : null,
    song.bpm ? `${song.bpm} BPM` : null,
    song.timeSignature || null,
  ].filter(Boolean);

  const chart = String(song.lyrics ?? '').replace(/\r\n?/g, '\n');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(song.title)}</title>
    <style>
      :root { color-scheme: light; --reading-size: 14px; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 2.25rem 1.25rem 3.5rem;
        background: #f7f6f3;
        color: #16181d;
        font: 17px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      }
      main { max-width: 52rem; margin: 0 auto; }
      .controls { display: flex; gap: 0.6rem; align-items: center; margin-bottom: 1.75rem; }
      .controls button,
      .controls a {
        padding: 0.5rem 0.9rem;
        border: 1px solid #16181d;
        border-radius: 0.45rem;
        background: #16181d;
        color: #f7f6f3;
        font: inherit;
        font-size: 0.9rem;
        font-weight: 500;
        text-decoration: none;
        cursor: pointer;
      }
      .controls a { background: transparent; color: #16181d; }
      .size-buttons { margin-left: auto; display: flex; gap: 0.35rem; }
      .size-buttons button {
        min-width: 2.5rem;
        background: transparent;
        color: #16181d;
        font-weight: 600;
      }
      .size-buttons button:disabled { opacity: 0.4; cursor: default; }
      header { border-bottom: 2px solid #16181d; padding-bottom: 0.7rem; margin-bottom: 1.1rem; }
      h1 { margin: 0 0 0.25rem; font-size: 1.6rem; letter-spacing: -0.01em; }
      .meta { margin: 0; color: #5c626e; font-size: 0.9rem; }
      pre.chart {
        margin: 0;
        font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
        font-size: var(--reading-size);
        line-height: 1.5;
        white-space: pre;
        overflow-x: auto;
      }
      .empty { color: #5c626e; font-style: italic; }
      @page { margin: 12mm 13mm; }
      @media print {
        body { padding: 0; background: #fff; }
        .controls { display: none; }
        /* A chart is typed to a width; on paper it must not be clipped. */
        pre.chart { overflow: visible; }
      }
    </style>
  </head>
  <body>
    <main>
      <div class="controls">
        <button type="button" onclick="window.print()">Print</button>
        <a href="/">Back to the song list</a>
        <span class="size-buttons">
          <button type="button" data-step="down" aria-label="Smaller text">A−</button>
          <button type="button" data-step="up" aria-label="Bigger text">A+</button>
        </span>
      </div>
      <header>
        <h1>${escapeHtml(song.title)}</h1>
        ${meta.length ? `<p class="meta">${escapeHtml(meta.join(' · '))}</p>` : ''}
      </header>
      ${
        chart.trim()
          ? `<pre class="chart">${escapeHtml(chart)}</pre>`
          : '<p class="empty">No chart written for this song yet.</p>'
      }
    </main>
    <script>
      (function () {
        var sizes = [10, 11, 12, 13, 14, 15, 17, 19, 21];
        var key = 'songbook.chartSize';
        var current = 4;
        var root = document.documentElement;
        function remember(size) {
          try {
            window.localStorage.setItem(key, String(size));
          } catch (error) {
            // Storage can be refused; the choice then lasts for this page only.
          }
        }
        try {
          var saved = sizes.indexOf(Number(window.localStorage.getItem(key)));
          if (saved !== -1) current = saved;
        } catch (error) {
          current = 4;
        }
        function apply() {
          root.style.setProperty('--reading-size', sizes[current] + 'px');
          remember(sizes[current]);
          document.querySelectorAll('[data-step]').forEach(function (button) {
            button.disabled =
              button.dataset.step === 'down' ? current === 0 : current === sizes.length - 1;
          });
        }
        document.addEventListener('click', function (event) {
          var button = event.target.closest('[data-step]');
          if (!button) return;
          current += button.dataset.step === 'up' ? 1 : -1;
          current = Math.max(0, Math.min(sizes.length - 1, current));
          apply();
        });
        apply();
      })();
    </script>
  </body>
</html>
`;
}

// A whole setlist's charts as one printing job, in the order the band plays
// them: one song to a page, each page saying where it sits in the set, so a
// sheet can be picked up off the floor and put back. A song starts a page of its
// own and is kept off a page break where it can be, so no chart is cut in half
// just because it landed on a boundary. A chart taller than a page still has to
// split — there is nowhere else for it to go — which is what the A− button and
// the smaller default type here are for.
//
// A song with no chart yet still gets its page, empty, so the packet stays in
// set order and the gaps are easy to find and fill in later.
export function setlistChartPackPage(setlist) {
  const entries = setlist.songs ?? [];
  const total = entries.length;
  const written = entries.filter(entry => String(entry.song?.lyrics ?? '').trim()).length;

  const sections = entries
    .map((entry, index) => {
      const song = entry.song ?? {};
      const meta = [
        song.artist || null,
        song.key ? `Key ${song.key}` : null,
        song.bpm ? `${song.bpm} BPM` : null,
        song.timeSignature || null,
      ].filter(Boolean);
      const chart = String(song.lyrics ?? '').replace(/\r\n?/g, '\n');

      return `      <section class="song">
        <p class="eyebrow">${escapeHtml(setlist.name)} · ${index + 1} of ${total}</p>
        <header class="song-head">
          <h1>${escapeHtml(song.title ?? '')}</h1>
          ${meta.length ? `<p class="meta">${escapeHtml(meta.join(' · '))}</p>` : ''}
        </header>
        ${
          chart.trim()
            ? `<pre class="chart">${escapeHtml(chart)}</pre>`
            : '<p class="empty">No chart written for this song yet.</p>'
        }
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(setlist.name)} — charts</title>
    <style>
      :root { color-scheme: light; --chart-size: 13px; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 2.25rem 1.25rem 3.5rem;
        background: #f7f6f3;
        color: #16181d;
        font: 17px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      }
      main { max-width: 52rem; margin: 0 auto; }
      .controls { display: flex; gap: 0.6rem; align-items: center; margin-bottom: 1.75rem; flex-wrap: wrap; }
      .controls button,
      .controls a {
        padding: 0.5rem 0.9rem;
        border: 1px solid #16181d;
        border-radius: 0.45rem;
        background: #16181d;
        color: #f7f6f3;
        font: inherit;
        font-size: 0.9rem;
        font-weight: 500;
        text-decoration: none;
        cursor: pointer;
      }
      .controls a { background: transparent; color: #16181d; }
      .controls .count { color: #5c626e; font-size: 0.9rem; }
      .size-buttons { margin-left: auto; display: flex; gap: 0.35rem; }
      .size-buttons button {
        min-width: 2.5rem;
        background: transparent;
        color: #16181d;
        font-weight: 600;
      }
      .size-buttons button:disabled { opacity: 0.4; cursor: default; }
      .eyebrow {
        margin: 0 0 0.15rem;
        color: #5c626e;
        font-size: 0.78rem;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .song-head { border-bottom: 2px solid #16181d; padding-bottom: 0.6rem; margin-bottom: 1rem; }
      h1 { margin: 0 0 0.2rem; font-size: 1.5rem; letter-spacing: -0.01em; }
      .meta { margin: 0; color: #5c626e; font-size: 0.9rem; }
      pre.chart {
        margin: 0;
        font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
        font-size: var(--chart-size);
        line-height: 1.5;
        white-space: pre;
        overflow-x: auto;
      }
      .empty { margin: 0; color: #5c626e; font-style: italic; }

      /* One song to a page on paper. On screen the songs simply follow each
         other with room between them. */
      section.song + section.song {
        margin-top: 3rem;
        break-before: page;
        page-break-before: always;
      }
      section.song {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      @page { margin: 12mm 13mm; }
      @media print {
        body { padding: 0; background: #fff; }
        main { max-width: none; }
        .controls { display: none; }
        section.song + section.song { margin-top: 0; }
        /* A chart is typed to a width; on paper it must not be clipped. */
        pre.chart { overflow: visible; }
      }
    </style>
  </head>
  <body>
    <main>
      <div class="controls">
        <button type="button" onclick="window.print()">Print all charts</button>
        <a href="/">Back to the song list</a>
        <span class="count">${total} ${total === 1 ? 'song' : 'songs'} · ${written} with charts</span>
        <span class="size-buttons">
          <button type="button" data-step="down" aria-label="Smaller text">A−</button>
          <button type="button" data-step="up" aria-label="Bigger text">A+</button>
        </span>
      </div>
${total ? sections : '      <p class="empty">This setlist is empty.</p>'}
    </main>
    <script>
      (function () {
        var sizes = [9, 10, 11, 12, 13, 14, 15, 17, 19, 21];
        var key = 'songbook.packSize';
        var current = 4;
        var root = document.documentElement;
        function remember(size) {
          try {
            window.localStorage.setItem(key, String(size));
          } catch (error) {
            // Storage can be refused; the choice then lasts for this page only.
          }
        }
        try {
          var saved = sizes.indexOf(Number(window.localStorage.getItem(key)));
          if (saved !== -1) current = saved;
        } catch (error) {
          current = 4;
        }
        function apply() {
          root.style.setProperty('--chart-size', sizes[current] + 'px');
          remember(sizes[current]);
          document.querySelectorAll('[data-step]').forEach(function (button) {
            button.disabled =
              button.dataset.step === 'down' ? current === 0 : current === sizes.length - 1;
          });
        }
        document.addEventListener('click', function (event) {
          var button = event.target.closest('[data-step]');
          if (!button) return;
          current += button.dataset.step === 'up' ? 1 : -1;
          current = Math.max(0, Math.min(sizes.length - 1, current));
          apply();
        });
        apply();
      })();
    </script>
  </body>
</html>
`;
}
