function library(file) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(`vendor/lib/${file}`, import.meta.url);
    script.onload = resolve;
    script.onerror = () => reject(new Error('A tool file could not load. Refresh the page to try again.'));
    document.head.append(script);
  });
}

const scripts = new Map();
function load(file) {
  if (!scripts.has(file)) {
    scripts.set(file, library(file).catch(error => {
      scripts.delete(file);
      throw error;
    }));
  }
  return scripts.get(file);
}

function action(label, callback, primary = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `action${primary ? ' primary' : ''}`;
  button.textContent = label;
  button.addEventListener('click', callback);
  return button;
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const stem = name => name.replace(/\.[^.]+$/, '') || 'download';
const extension = name => name.split('.').pop().toLowerCase();
const fileField = (label, accept = '', multiple = false) =>
  `<label class="field drop-target">${label}<input id="files" type="file" ${accept ? `accept="${accept}"` : ''} ${multiple ? 'multiple' : ''} required></label>`;

function status(node, message = '', error = false) {
  node.textContent = message;
  node.toggleAttribute('data-error', error);
}

function fileDrop(input) {
  const area = input.closest('.drop-target');
  area.addEventListener('dragover', event => {
    if (input.disabled || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    area.classList.add('dragging');
  });
  area.addEventListener('dragleave', () => area.classList.remove('dragging'));
  area.addEventListener('drop', event => {
    event.preventDefault();
    area.classList.remove('dragging');
    if (input.disabled || !event.dataTransfer.files.length) return;
    const files = new DataTransfer();
    const dropped = [...event.dataTransfer.files];
    for (const file of input.multiple ? dropped : dropped.slice(0, 1)) files.items.add(file);
    input.files = files.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function formTool(root, fields, label, run) {
  root.innerHTML = `<form>${fields}
    <div class="actions"><button class="action primary" type="submit">${label}</button></div>
    <p class="status" role="status" aria-live="polite"></p>
  </form><div class="result"></div>`;
  const form = root.querySelector('form');
  const note = root.querySelector('.status');
  const result = root.querySelector('.result');
  const submit = root.querySelector('[type=submit]');
  const input = root.querySelector('#files');
  if (input) fileDrop(input);
  form.addEventListener('input', () => {
    if (form.getAttribute('aria-busy') === 'true') return;
    result.replaceChildren();
    status(note);
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const controls = [...form.elements].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    result.replaceChildren();
    form.setAttribute('aria-busy', 'true');
    status(note, 'Working…');
    try {
      const message = await run({ files: input ? [...input.files] : [], result, note });
      status(note, message);
    } catch (error) {
      status(note, error.message || 'Something went wrong. Check your file and try again.', true);
    } finally {
      controls.forEach(control => { control.disabled = false; });
      form.removeAttribute('aria-busy');
    }
  });
  return { input, submit, note, result };
}

async function json(root) {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('vendor/lib/jsoneditor.min.css', import.meta.url);
  document.head.append(css);
  await load('jsoneditor.min.js');
  root.innerHTML = '<div class="json-workbench"><div class="actions"></div><div class="json-host" aria-label="JSON editor"></div><p class="status" role="status"></p></div>';
  const note = root.querySelector('.status');
  const editor = new JSONEditor(root.querySelector('.json-host'), {
    mode: 'code',
    modes: ['code', 'tree'],
    statusBar: false,
    onError: error => status(note, error.message, true),
    onChange: () => status(note),
  });
  editor.setText(JSON.stringify({ hello: 'world' }, null, 2));
  function format(spaces) {
    try {
      const output = formatJson(editor.getText(), spaces);
      if (editor.getMode() !== 'code') editor.setMode('code');
      editor.setText(output);
      status(note, spaces ? 'JSON formatted.' : 'JSON minified.');
    } catch (error) {
      status(note, `Check your JSON. ${error.message}`, true);
    }
  }
  root.querySelector('.actions').append(
    action('Format', () => format(2), true),
    action('Minify', () => format(0)),
    action('Copy', async () => {
      try {
        await navigator.clipboard.writeText(editor.getText());
        status(note, 'Copied to clipboard.');
      } catch {
        status(note, 'Clipboard access is unavailable. Select and copy the text in the editor.', true);
      }
    }),
    action('Download JSON', () => {
      try {
        const content = editor.getText();
        JSON.parse(content);
        download(new Blob([content], { type: 'application/json' }), 'data.json');
      } catch {
        status(note, 'Fix the JSON before downloading it.', true);
      }
    }),
  );
}

export function formatJson(source, spaces = 2) {
  JSON.parse(source);
  // Keep the original literals so formatting preserves large numbers and duplicate keys.
  const tokens = source.match(/"(?:[^"\\]|\\.)*"|[{}\[\]:,]|[^\s{}\[\]:,]+/g);
  if (!spaces) return tokens.join('');
  const pairs = { '{': '}', '[': ']' };
  let depth = 0;
  const newLine = () => '\n' + ' '.repeat(depth * spaces);
  return tokens.map((token, index) => {
    if (pairs[token] && tokens[index + 1] !== pairs[token]) {
      depth++;
      return token + newLine();
    }
    if ((token === '}' || token === ']') && pairs[tokens[index - 1]] !== token) {
      depth--;
      return newLine() + token;
    }
    if (token === ',') return ',' + newLine();
    return token === ':' ? ': ' : token;
  }).join('');
}

function qr(root) {
  const fields = '<label class="field">Link or text<textarea rows="3" placeholder="https://example.com" maxlength="2500" required></textarea></label>';
  formTool(root, fields, 'Make QR code', async ({ result }) => {
    const value = root.querySelector('textarea').value.trim();
    if (!value) throw new Error('Enter a link or some text first.');
    await load('qrcodegen.js');
    let code;
    try {
      code = qrcodegen.QrCode.encodeText(value, qrcodegen.QrCode.Ecc.MEDIUM);
    } catch {
      throw new Error('This text is too long for one QR code. Try a shorter version.');
    }
    const size = code.size + 8;
    const path = [];
    for (let y = 0; y < code.size; y++) {
      for (let x = 0; x < code.size; x++) {
        if (code.getModule(x, y)) path.push(`M${x + 4},${y + 4}h1v1h-1z`);
      }
    }
    const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="512" height="512" shape-rendering="crispEdges" role="img" aria-label="Generated QR code"><path fill="#fff" d="M0,0h${size}v${size}H0z"/><path d="${path.join('')}"/></svg>`;
    const figure = document.createElement('figure');
    figure.innerHTML = markup;
    result.append(figure, action('Download SVG', () => {
      download(new Blob([markup], { type: 'image/svg+xml' }), 'qr-code.svg');
    }, true));
    return 'Your QR code is ready.';
  });
}

export function pageIndexes(value, total) {
  const pages = new Set();
  for (const part of value.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Enter page numbers or ranges, for example 1, 3-5.');
    const first = Number(match[1]);
    const last = Number(match[2] || match[1]);
    if (first < 1 || last < first || last > total) {
      throw new Error(`Choose pages between 1 and ${total} and put the lower number first in each range.`);
    }
    for (let page = first; page <= last; page++) pages.add(page - 1);
  }
  return [...pages];
}

function pdf(root) {
  const fields = `<label class="field">What would you like to do?
    <select id="pdf-task"><option value="merge">Merge PDFs</option><option value="extract">Extract PDF pages</option><option value="images">Turn images into a PDF</option></select>
    </label>${fileField('Choose PDFs or drop them here', '.pdf,application/pdf', true)}
    <label class="field" hidden>Pages to keep<input id="pages" placeholder="1, 3-5" disabled></label>`;
  const { input, note } = formTool(root, fields, 'Make PDF', async ({ files, result }) => {
    const mode = task.value;
    if (mode === 'merge' && files.length < 2) throw new Error('Choose at least two PDFs to merge.');
    if (mode !== 'images' && files.some(file => extension(file.name) !== 'pdf')) throw new Error('Choose a PDF file for this action.');
    if (mode === 'images' && files.some(file => !['png', 'jpg', 'jpeg'].includes(extension(file.name)))) {
      throw new Error('Choose PNG or JPEG images for this action.');
    }
    await load('pdf-lib.min.js');
    const { PDFDocument } = PDFLib;
    const output = await PDFDocument.create();
    for (const file of files) {
      const bytes = await file.arrayBuffer();
      if (mode === 'images') {
        const image = extension(file.name) === 'png' ? await output.embedPng(bytes) : await output.embedJpg(bytes);
        const dimensions = image.scale(Math.min(1, 1000 / Math.max(image.width, image.height)));
        const page = output.addPage([dimensions.width, dimensions.height]);
        page.drawImage(image, { x: 0, y: 0, ...dimensions });
      } else {
        let source;
        try {
          source = await PDFDocument.load(bytes);
        } catch {
          throw new Error(`Could not open “${file.name}”. Check that it is a valid, unlocked PDF.`);
        }
        const indexes = mode === 'extract' ? pageIndexes(pages.value, source.getPageCount()) : source.getPageIndices();
        const copied = await output.copyPages(source, indexes);
        for (const page of copied) output.addPage(page);
      }
    }
    const name = mode === 'extract' ? `${stem(files[0].name)}-pages.pdf` : mode === 'images' ? 'images.pdf' : 'merged.pdf';
    const blob = new Blob([await output.save()], { type: 'application/pdf' });
    result.append(action('Download PDF', () => download(blob, name), true));
    const count = output.getPageCount();
    return `Your PDF has ${count} ${count === 1 ? 'page' : 'pages'}.`;
  });
  const task = root.querySelector('#pdf-task');
  const pages = root.querySelector('#pages');
  const fileLabel = input.parentElement.firstChild;
  task.addEventListener('change', () => {
    const mode = task.value;
    const extract = mode === 'extract';
    const images = mode === 'images';
    pages.closest('label').hidden = !extract;
    pages.disabled = !extract;
    pages.required = extract;
    input.multiple = !extract;
    input.accept = images ? 'image/png,image/jpeg,.png,.jpg,.jpeg' : '.pdf,application/pdf';
    fileLabel.textContent = images ? 'Choose PNG or JPEG images' : extract ? 'Choose a PDF' : 'Choose PDFs or drop them here';
    input.value = '';
  });
  input.addEventListener('change', () => {
    const names = [...input.files].map(file => file.name).join(' → ');
    if (input.files.length > 1) status(note, `Page order: ${names}`);
  });
}

function word(root) {
  formTool(root, fileField('Choose a Word document or drop it here', '.docx'), 'Convert document', async ({ files: [file], result }) => {
    if (extension(file.name) !== 'docx') throw new Error('Choose a .docx Word document.');
    await Promise.all([load('mammoth.browser.min.js'), load('purify.min.js')]);
    const arrayBuffer = await file.arrayBuffer();
    let converted, text;
    try {
      [converted, text] = await Promise.all([
        mammoth.convertToHtml({ arrayBuffer }), mammoth.extractRawText({ arrayBuffer }),
      ]);
    } catch {
      throw new Error('This document could not be opened. Check the file or save a fresh .docx copy and try again.');
    }
    const clean = DOMPurify.sanitize(converted.value, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['style', 'form'],
      FORBID_ATTR: ['style', 'srcset', 'ping'],
    });
    const template = document.createElement('template');
    template.innerHTML = clean;
    for (const image of template.content.querySelectorAll('img[src]')) {
      if (!/^data:image\/(?:png|jpe?g|gif|webp|bmp);base64,/i.test(image.getAttribute('src'))) image.removeAttribute('src');
    }
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>body{margin:1rem;font:16px/1.6 system-ui;color:#123452;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:.4rem}</style><title>Converted Word document</title><body>${template.innerHTML}</body></html>`;
    const controls = document.createElement('div');
    controls.className = 'actions result-actions';
    controls.append(
      action('Download HTML', () => download(new Blob([html], { type: 'text/html;charset=utf-8' }), `${stem(file.name)}.html`), true),
      action('Download text', () => download(new Blob([text.value], { type: 'text/plain;charset=utf-8' }), `${stem(file.name)}.txt`)),
    );
    const preview = document.createElement('iframe');
    preview.className = 'doc-preview';
    preview.title = 'Converted document preview';
    preview.setAttribute('sandbox', '');
    preview.referrerPolicy = 'no-referrer';
    preview.srcdoc = html;
    result.append(controls, preview);
    return 'Your document is ready to preview and download.';
  });
}

function zip(root) {
  const fields = `<label class="field">What would you like to do?
    <select id="zip-task"><option value="pack">Make a ZIP</option><option value="open">Open a ZIP</option></select></label>
    ${fileField('Choose files or drop them here', '', true)}`;
  const { input, submit, note } = formTool(root, fields, 'Make ZIP', async ({ files, result }) => {
    await load('jszip.min.js');
    if (task.value === 'pack') {
      const archive = new JSZip();
      for (const file of files) {
        const base = stem(file.name);
        let name = file.name;
        let count = 2;
        while (archive.file(name)) name = `${base} (${count++})${file.name.slice(base.length)}`;
        archive.file(name, file);
      }
      const blob = await archive.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      result.append(action('Download ZIP', () => download(blob, 'files.zip'), true));
      return `ZIP ready with ${files.length} ${files.length === 1 ? 'file' : 'files'}.`;
    }
    let archive;
    try {
      archive = await JSZip.loadAsync(await files[0].arrayBuffer());
    } catch {
      throw new Error('Could not open this ZIP. Check that the file is a valid ZIP without a password.');
    }
    const list = document.createElement('ul');
    list.className = 'file-list';
    const entries = Object.values(archive.files).filter(entry => !entry.dir);
    for (const entry of entries) {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = entry.name;
      const button = action('Download', async () => {
        button.disabled = true;
        try {
          const blob = await entry.async('blob');
          download(blob, entry.name.split('/').pop() || 'download');
        } catch {
          status(note, `Could not extract “${entry.name}”.`, true);
        } finally {
          button.disabled = false;
        }
      });
      button.setAttribute('aria-label', `Download ${entry.name}`);
      row.append(name, button);
      list.append(row);
    }
    if (entries.length) result.append(list);
    return entries.length ? `${entries.length} ${entries.length === 1 ? 'file' : 'files'} in this ZIP.` : 'This ZIP is empty.';
  });
  const task = root.querySelector('#zip-task');
  const fileLabel = input.parentElement.firstChild;
  task.addEventListener('change', () => {
    const open = task.value === 'open';
    input.multiple = !open;
    input.accept = open ? '.zip,application/zip' : '';
    input.value = '';
    fileLabel.textContent = open ? 'Choose a ZIP or drop it here' : 'Choose files or drop them here';
    submit.textContent = open ? 'Open ZIP' : 'Make ZIP';
  });
}

function convert(root) {
  const fields = `${fileField('Choose a file or drop it here')}
    <label class="field">Convert to<select id="format" required disabled><option value="">Choose a file first</option></select></label>`;
  let selected, engine;
  const { input, submit, note, result } = formTool(root, fields, 'Convert file', async ({ note, result }) => {
    const target = format.value;
    const blob = await engine.convert(selected, target, progress => {
      if (Number.isFinite(progress)) status(note, `Converting… ${Math.min(99, Math.max(0, Math.round(progress)))}%`);
    });
    const name = `${stem(selected.name)}.${target}`;
    result.append(action(`Download ${target.toUpperCase()}`, () => download(blob, name), true));
    return `Ready to download ${name}.`;
  });
  const format = root.querySelector('#format');
  submit.disabled = true;
  input.addEventListener('change', async () => {
    const file = input.files[0];
    selected = null;
    format.disabled = submit.disabled = true;
    format.replaceChildren(new Option(file ? 'Finding formats…' : 'Choose a file first', ''));
    result.replaceChildren();
    if (!file) return;
    try {
      engine ??= await import('./vendor/convert/engine.js');
      const resolved = await engine.inspect(file);
      if (input.files[0] !== file) return;
      if (!resolved) {
        format.replaceChildren(new Option('No available formats', ''));
        status(note, 'This file type has no available conversions.', true);
        return;
      }
      selected = resolved.file;
      format.replaceChildren(...resolved.targets.map(target => new Option(target.toUpperCase(), target)));
      format.disabled = submit.disabled = false;
      status(note, `Choose an output format for ${file.name}.`);
    } catch (error) {
      if (input.files[0] !== file) return;
      format.replaceChildren(new Option('Formats could not load', ''));
      status(note, 'The converter could not open this file. Choose another file or refresh the page.', true);
      console.error(error);
    }
  });
}

const tools = { json, qr, pdf, word, zip, convert };
export const openTool = (id, root) => tools[id](root);
