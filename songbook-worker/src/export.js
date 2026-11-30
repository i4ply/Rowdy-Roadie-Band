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
// them: a song starts a sheet of its own, and a chart that runs past a sheet
// carries on over as many sheets as it needs. Every sheet repeats the song, its
// key and tempo, where it sits in the set and which sheet of that song it is —
// a sheet that ends up on the floor can be put back where it belongs.
//
// The split is worked out in the page, because where the sheets fall depends on
// the type size the band has chosen: the script measures a line and a header at
// that size and cuts the chart to fit. The sections below are the whole chart,
// one per song, and they stay on their own if the script never runs.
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
      ]
        .filter(Boolean)
        .join(' · ');
      const chart = String(song.lyrics ?? '').replace(/\r\n?/g, '\n');
      const title = escapeHtml(song.title ?? '');

      return `      <section class="song" data-position="${index + 1} of ${total}" data-title="${title}" data-meta="${escapeHtml(meta)}">
        <p class="eyebrow">${escapeHtml(setlist.name)} · ${index + 1} of ${total}</p>
        <header class="song-head">
          <h1>${title}</h1>
          ${meta ? `<p class="meta">${escapeHtml(meta)}</p>` : ''}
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
      .sheet-summary { margin: -0.75rem 0 1.6rem; color: #5c626e; font-size: 0.85rem; line-height: 1.5; }
      .sheet-summary b { color: #16181d; font-weight: 600; }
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
      /* The one-line header on a song's later sheets. */
      .runhead {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 1rem;
        border-bottom: 1px solid #16181d;
        padding-bottom: 0.3rem;
        margin-bottom: 0.7rem;
        font-size: 0.82rem;
      }
      /* Always one line: a long title gives way with an ellipsis rather than
         wrapping, which would push the chart past the sheet. */
      .runhead-title {
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .runhead-meta { color: #5c626e; white-space: nowrap; }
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

      /* A sheet is one page of one song. On screen the sheets follow each other
         with room between them; on paper each one starts a page. */
      section.sheet + section.sheet,
      section.song + section.song {
        margin-top: 3rem;
        break-before: page;
        page-break-before: always;
      }
      section.sheet,
      section.song {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      @page { size: A4; margin: 12mm 13mm; }
      @media print {
        body { padding: 0; background: #fff; }
        main { max-width: none; }
        .controls { display: none; }
        .sheet-summary { display: none; }
        section.sheet + section.sheet,
        section.song + section.song { margin-top: 0; }
        /* A chart is typed to a width; on paper it must not be clipped. */
        pre.chart { overflow: visible; }
      }
    </style>
  </head>
  <body>
    <main data-setlist="${escapeHtml(setlist.name)}">
      <div class="controls">
        <button type="button" onclick="window.print()">Print all charts</button>
        <a href="/">Back to the song list</a>
        <span class="count">${total} ${total === 1 ? 'song' : 'songs'} · ${written} with charts</span>
        <span class="size-buttons">
          <button type="button" data-step="down" aria-label="Smaller text">A−</button>
          <button type="button" data-step="up" aria-label="Bigger text">A+</button>
        </span>
      </div>
      <p id="sheet-summary" class="sheet-summary"></p>
      <div id="sheets"></div>
      <div id="flow">
${total ? sections : '        <p class="empty">This setlist is empty.</p>'}
      </div>
    </main>
    <script>
      (function () {
        var sizes = [9, 10, 11, 12, 13, 14, 15, 17, 19, 21];
        var storageKey = 'songbook.packSize';
        var current = 4;
        var root = document.documentElement;
        var flow = document.getElementById('flow');
        var sheets = document.getElementById('sheets');
        var main = document.querySelector('main');
        var summaryNode = document.getElementById('sheet-summary');
        var setlistName = main.getAttribute('data-setlist') || '';
        // A4 with the 12mm top and bottom margins the @page rule asks for.
        var pageHeightPx = ((297 - 24) / 25.4) * 96;
        var safetyPx = 12;

        try {
          var saved = sizes.indexOf(Number(window.localStorage.getItem(storageKey)));
          if (saved !== -1) current = saved;
        } catch (error) {
          current = 4;
        }

        function remember(size) {
          try {
            window.localStorage.setItem(storageKey, String(size));
          } catch (error) {
            // Storage can be refused; the choice then lasts for this page only.
          }
        }

        function markButtons() {
          [].forEach.call(document.querySelectorAll('[data-step]'), function (button) {
            button.disabled =
              button.getAttribute('data-step') === 'down'
                ? current === 0
                : current === sizes.length - 1;
          });
        }

        // Height of a block, measured off a hidden copy of it.
        function measure(inner) {
          var probe = document.createElement('section');
          probe.className = 'sheet';
          probe.style.cssText =
            'position:absolute;visibility:hidden;left:-9999px;overflow:hidden;';
          probe.innerHTML = inner;
          sheets.appendChild(probe);
          var height = probe.getBoundingClientRect().height || 0;
          sheets.removeChild(probe);
          return height;
        }

        // How many chart lines fit at this type size: fewer under the full block
        // a song opens with, more under the single line that follows it.
        function capacity() {
          var line = document.createElement('pre');
          line.className = 'chart';
          line.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;';
          line.textContent = 'X';
          sheets.appendChild(line);
          var lineHeight = line.getBoundingClientRect().height || 20;
          sheets.removeChild(line);

          var full = measure(
            '<p class="eyebrow">X</p><header class="song-head"><h1>X</h1><p class="meta">X</p></header>',
          );
          var running = measure(
            '<header class="runhead"><span class="runhead-title">X</span><span class="runhead-meta">X</span></header>',
          );

          function fit(headerHeight) {
            var lines = Math.floor((pageHeightPx - headerHeight - safetyPx) / lineHeight);
            return lines > 4 ? lines : 4;
          }

          return { first: fit(full || 75), rest: fit(running || 32) };
        }

        function buildSheet(song, chunk, number, count) {
          var section = document.createElement('section');
          section.className = 'sheet';

          if (number === 1) {
            var eyebrow = document.createElement('p');
            eyebrow.className = 'eyebrow';
            var parts = [setlistName, song.position];
            if (count > 1) parts.push('sheet 1 of ' + count);
            eyebrow.textContent = parts.filter(Boolean).join(' · ');
            section.appendChild(eyebrow);

            var header = document.createElement('header');
            header.className = 'song-head';
            var title = document.createElement('h1');
            title.textContent = song.title;
            header.appendChild(title);
            if (song.meta) {
              var meta = document.createElement('p');
              meta.className = 'meta';
              meta.textContent = song.meta;
              header.appendChild(meta);
            }
            section.appendChild(header);
          } else {
            // One line rather than a whole title block: it costs a couple of
            // chart lines instead of eight, and still says which song this is
            // and which of its sheets you are holding.
            var running = document.createElement('header');
            running.className = 'runhead';

            var runningTitle = document.createElement('span');
            runningTitle.className = 'runhead-title';
            runningTitle.textContent = song.title;
            running.appendChild(runningTitle);

            var runningMeta = document.createElement('span');
            runningMeta.className = 'runhead-meta';
            runningMeta.textContent = [song.meta, 'sheet ' + number + ' of ' + count]
              .filter(Boolean)
              .join(' · ');
            running.appendChild(runningMeta);

            section.appendChild(running);
          }

          if (chunk === null) {
            var empty = document.createElement('p');
            empty.className = 'empty';
            empty.textContent = 'No chart written for this song yet.';
            section.appendChild(empty);
          } else {
            var pre = document.createElement('pre');
            pre.className = 'chart';
            pre.textContent = chunk.join('\\n');
            section.appendChild(pre);
          }

          return section;
        }

        // Split every song's chart into as many sheets as it needs at this size.
        function build() {
          var songs = [].slice.call(flow.querySelectorAll('section.song'));
          if (!songs.length) return;

          var caps = capacity();
          var built = document.createDocumentFragment();
          var counts = [];
          var totalSheets = 0;

          songs.forEach(function (node) {
            var pre = node.querySelector('pre.chart');
            var song = {
              title: node.getAttribute('data-title') || '',
              meta: node.getAttribute('data-meta') || '',
              position: node.getAttribute('data-position') || '',
            };

            var chunks = [];
            if (!pre) {
              chunks.push(null);
            } else {
              var lines = pre.textContent.split('\\n');
              // The song's first sheet carries the title block; the rest carry
              // a single line, so they hold more of the chart.
              var at = 0;
              while (at < lines.length) {
                var size = chunks.length === 0 ? caps.first : caps.rest;
                chunks.push(lines.slice(at, at + size));
                at += size;
              }
              if (!chunks.length) chunks.push([]);
            }

            chunks.forEach(function (chunk, index) {
              built.appendChild(buildSheet(song, chunk, index + 1, chunks.length));
            });

            // The count is known before printing, so the band can see what a
            // size costs them rather than finding out at the printer.
            counts.push({ title: song.title, sheets: chunks.length });
            totalSheets += chunks.length;
          });

          sheets.replaceChildren(built);
          flow.hidden = true;

          summaryNode.textContent = '';
          var lead = document.createElement('b');
          lead.textContent = sizes[current] + 'px';
          summaryNode.appendChild(lead);
          var rest = counts
            .map(function (entry) {
              return ' · ' + entry.title + ' ' + entry.sheets + (entry.sheets === 1 ? ' sheet' : ' sheets');
            })
            .join('');
          summaryNode.appendChild(
            document.createTextNode(rest + ' · ' + totalSheets + ' sheets in all'),
          );
        }

        function setSize(next) {
          current = Math.max(0, Math.min(sizes.length - 1, next));
          root.style.setProperty('--chart-size', sizes[current] + 'px');
          remember(sizes[current]);
          markButtons();
          build();
        }

        document.addEventListener('click', function (event) {
          var button = event.target.closest('[data-step]');
          if (!button) return;
          setSize(current + (button.getAttribute('data-step') === 'up' ? 1 : -1));
        });

        root.style.setProperty('--chart-size', sizes[current] + 'px');
        markButtons();
        build();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
        window.addEventListener('beforeprint', build);
      })();
    </script>
  </body>
</html>
`;
}
