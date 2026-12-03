const icons = {
  ascii: '<path d="m8 6-5 6 5 6m8-12 5 6-5 6m-2-15-4 18"/>',
  paint: '<path d="M12 3a9 9 0 1 0 0 18h1.5a1.7 1.7 0 0 0 1.2-2.9 1.7 1.7 0 0 1 1.2-2.9h2A3.1 3.1 0 0 0 21 12a9 9 0 0 0-9-9Z"/><path d="M7.5 11h.01M10 7.5h.01m4 0h.01m3 2.5h.01" stroke-width="2.8"/>',
  svg: '<path d="m12 3 8 5-8 5-8-5 8-5Zm-8 9 8 5 8-5m-16 4 8 5 8-5"/>',
  loop: '<path d="M19.5 11.5a7.5 7.5 0 1 0-2 5.2m2-10.2v5h-5"/><path d="M11 8v7m-3.5-3.5h7"/>',
  json: '<path d="M8 3H7a2 2 0 0 0-2 2v4a3 3 0 0 1-2 3 3 3 0 0 1 2 3v4a2 2 0 0 0 2 2h1m8-18h1a2 2 0 0 1 2 2v4a3 3 0 0 0 2 3 3 3 0 0 0-2 3v4a2 2 0 0 1-2 2h-1"/>',
  qr: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0v3h3v4m4-7v3m-7 4h.01m7 0h.01M6.5 6.5h.01m11 0h.01m-11 11h.01"/>',
  pdf: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h6"/>',
  word: '<path d="M5 3h10l4 4v14H5zM15 3v5h4M8 12l1.5 5 2.5-4 2.5 4 1.5-5"/>',
  zip: '<path d="M5 3h14v18H5zm7 0v3m-2 0h2m0 0v3m0 0h2m-2 0v3m-2 0h2m-1 0v3m-1 0h4v3h-4z"/>',
  convert: '<path d="M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4"/>',
};

const groups = {
  'Image tools': [
    { id: 'ascify', name: 'Ascify', teaser: 'Turn media into ASCII art.', description: 'Open a photo, video, GIF, or 3D model and give it an ASCII or retro look.', icon: 'ascii', app: 'ascify', repo: 'sthpenguin/ascify' },
    { id: 'minipaint', name: 'miniPaint', teaser: 'Draw, crop, and edit images.', description: 'Open a picture or start with a blank canvas. Use layers, brushes, and filters to make it yours.', icon: 'paint', app: 'minipaint', repo: 'viliusle/miniPaint' },
    { id: 'svgomg', name: 'SVGOMG', teaser: 'Make an SVG file smaller.', description: 'Open an SVG or paste its markup, then download a lighter version.', icon: 'svg', app: 'svgomg', repo: 'jakearchibald/svgomg' },
  ],
  'Diagrams and data': [
    { id: 'loopy', name: 'LOOPY', teaser: 'Draw a system and see it run.', description: 'Draw circles and connect them with arrows, then press Play to see how changes spread.', icon: 'loop', app: 'loopy', repo: 'ncase/loopy' },
    { id: 'json', name: 'JSON Editor', teaser: 'Read, fix, and format JSON.', description: 'Paste JSON, then format it or switch to Tree to explore its structure.', icon: 'json', repo: 'josdejong/jsoneditor' },
    { id: 'qr', name: 'QR Code Generator', teaser: 'Make a QR code for text or a link.', description: 'Enter a link or any text to make a QR code you can download.', icon: 'qr', repo: 'nayuki/QR-Code-generator' },
  ],
  'Files and converters': [
    { id: 'pdf', name: 'PDF Tools', teaser: 'Merge PDFs or pull out pages.', description: 'Combine PDFs, save a few pages as a new document, or put images into a PDF.', icon: 'pdf', repo: 'Hopding/pdf-lib' },
    { id: 'word', name: 'Word Converter', teaser: 'Turn a Word file into HTML or text.', description: 'Open a .docx to preview it and download a clean HTML or plain-text version.', icon: 'word', repo: 'mwilliamson/mammoth.js' },
    { id: 'zip', name: 'ZIP Tools', teaser: 'Make a ZIP or open one.', description: 'Pack several files together or download individual files from an existing ZIP.', icon: 'zip', repo: 'Stuk/jszip' },
    { id: 'convert', name: 'Convert-it', teaser: 'Change the format of a file.', description: 'Convert images, video, audio, documents, and data. Choose a file to see its available formats.', icon: 'convert', repo: 'acchuang/convert-it' },
  ],
};

function icon(name) {
  return `<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg></span>`;
}

const main = document.querySelector('#main');
const id = new URLSearchParams(location.search).get('tool');
const tool = Object.values(groups).flat().find(item => item.id === id);

const still = tool || matchMedia('(prefers-reduced-motion: reduce)').matches;
new TopographyEngine('topo', still ? { speed: 0 } : {});

if (tool) {
  document.title = `${tool.name} · fadimrak`;
  const frameUrl = tool.app && `vendor/${tool.app}/${tool.id === 'minipaint' ? '?lang=en' : ''}`;
  main.innerHTML = `<section class="workspace">
    <header class="workspace-heading">
      <div class="workspace-nav">
        <a class="pill" href="./">← All tools</a>
        ${frameUrl ? `<a class="pill" href="${frameUrl}" target="_blank" rel="noopener">Open full screen ↗</a>` : ''}
      </div>
      <h1>${tool.name}</h1>
      <p>${tool.description}</p>
    </header>
    ${frameUrl ? `<iframe class="app-frame" title="${tool.name}" src="${frameUrl}" allow="clipboard-read; clipboard-write${tool.id === 'ascify' ? '; camera' : ''}"></iframe>` : '<div class="panel" id="workbench"><p role="status">Opening tool…</p></div>'}
    <p class="source"><a href="https://github.com/${tool.repo}" target="_blank" rel="noopener">${tool.name} source on GitHub ↗</a></p>
  </section>`;
  if (!frameUrl) {
    const workbench = document.querySelector('#workbench');
    import('./workbench.js').then(module => module.openTool(tool.id, workbench)).catch(error => {
      console.error(error);
      workbench.textContent = 'This tool could not open. Refresh the page to try again.';
    });
  }
} else {
  document.querySelector('#directory').innerHTML = Object.entries(groups).map(([group, tools]) => `
    <section class="group" aria-label="${group}">
      <h2>${group}</h2>
      <div class="grid">${tools.map((item, index) => `
        <a class="card" href="?tool=${item.id}" style="--delay: ${index * 45}ms">
          ${icon(item.icon)}<span><strong>${item.name}</strong><small>${item.teaser}</small></span><span class="card-arrow" aria-hidden="true">→</span>
        </a>`).join('')}
      </div>
    </section>`).join('');
}
