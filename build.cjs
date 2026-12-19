// Node 20+, using the same Marked and js-yaml releases as the original site.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const marked = require('./static/js/marked.min.js');
const yaml = require('./static/js/js-yaml.min.js');

process.chdir(__dirname);
const out = process.argv[2] || 'dist';
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
function write(file, data) {
    const target = path.join(out, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
}

// Version dependencies before consumers so a font change also versions its CSS.
const urls = new Map();
function version(file) {
    if (urls.has(file)) return urls.get(file);
    let bytes = fs.readFileSync(file);
    if (file.endsWith('.css')) {
        bytes = read(file).replace(/url\(["']?(\.\/[^"'?)]+)(?:\?[^"')]+)?["']?\)/g, (_, relative) => {
            const font = path.posix.join(path.posix.dirname(file), relative);
            return 'url("' + version(font) + '")';
        });
    }
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
    const name = file.replace(/(\.\w+)$/, '.' + hash + '$1');
    write(name, bytes);
    urls.set(file, '/' + name);
    return '/' + name;
}

const config = yaml.load(read('md/config.yml'));
const layout = read('layout.html');
const sections = {
    home: null,
    news: 'file-text-fill',
    publications: 'file-text-fill',
    project: 'code-slash',
    awards: 'award-fill',
};

function listitem(text) {
    const media = text.match(/<img\b[^>]*>|<video\b[^>]*>[\s\S]*?<\/video>/i);
    if (!media) return '<li>' + text + '</li>';
    const video = /^<video/i.test(media[0]);
    const tag = video ? media[0].replace(/<video\b[^>]*>/i, open =>
        open.replace(/\spreload(?:="[^"]*")?/gi, '')
            .replace(/>$/, ' muted playsinline autoplay loop preload="metadata" disablepictureinpicture>')) : media[0];
    return '<li class="project-item"><div class="project-text">' + text.replace(media[0], '') +
        '</div><div class="project-image-container">' +
        '<div class="media-status" role="status" aria-live="polite" hidden>' +
        '<span class="media-spinner" aria-hidden="true"></span>' +
        '<span class="media-status-text">Loading ' + (video ? 'video' : 'image') + '…</span></div>' +
        tag + '</div></li>';
}

// Keep each heading block-level, with an inline span for the marker on wrapped lines.
function heading(text, level) {
    return `<h${level}><span>${text}</span></h${level}>\n`;
}

marked.use({ mangle: false, headerIds: false, renderer: { listitem, heading } });

// Keep TeX backslashes, underscores and asterisks out of Markdown's inline parser.
const delimiters = /\$\$|\\\(|\\\[|\$(?=\S)|\\begin\{(?:equation|align|gather|multline)\*?\}/;
const formula = /^(?:\$\$[\s\S]+?\$\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]|\$(?!\$|\s)(?:\\.|[^$\n])+?(?<!\s)\$|\\begin\{((?:equation|align|gather|multline)\*?)\}[\s\S]+?\\end\{\1\})/;
let hasMath;
marked.use({ extensions: [{
    name: 'tex', level: 'inline',
    start(src) { const i = src.search(delimiters); if (i >= 0) return i; },
    tokenizer(src) {
        const match = formula.exec(src);
        if (match) return { type: 'tex', raw: match[0] };
    },
    renderer({ raw }) {
        hasMath = true;
        return raw.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    },
}] });

for (const [section, icon] of Object.entries(sections)) {
    hasMath = false;
    const content = marked.parse(read('md/' + section + '.md'));
    if (!content.trim()) throw new Error('Missing content for ' + section);
    const label = section === 'project' ? 'PROJECTS' : section.toUpperCase();
    const values = {
        ...config, section, content,
        heading: icon ? '<i class="bi bi-' + icon + '"></i>&nbsp;' + label : config['home-subtitle'],
        background: ['news', 'project'].includes(section) ? 'gray' : 'light',
        timeline: icon ? ' timeline' : '',
        math: hasMath ? ' data-math-src="' + version('static/js/tex-svg.js') + '"' : '',
    };
    const html = layout.replace(/\{\{([\w-]+)\}\}/g, (_, key) => {
        if (values[key] == null) throw new Error('Missing template value: ' + key);
        return values[key];
    }).replace(/(?<![\w-])(src|href|poster)="\/((?:static|assets)\/[^"]+\.(?:css|js|webp|png|jpe?g|svg|avif|gif))"/g,
        (_, attr, file) => attr + '="' + version(file) + '"');
    write(icon ? 'pages/' + section + '/index.html' : 'index.html', html);
}

// Public documents keep their permanent URLs. Only copy runtime assets.
for (const file of ['assets/pdf', 'assets/media', 'LICENSE', 'CNAME', '.nojekyll',
    'static/vendor/bootstrap-icons/LICENSE', 'static/vendor/swup/LICENSE',
    ...fs.readdirSync('static/vendor/fonts').filter(f => f.endsWith('-OFL.txt')).map(f => 'static/vendor/fonts/' + f)]) {
    fs.cpSync(file, path.join(out, file), { recursive: true });
}
console.log('Built ' + Object.keys(sections).length + ' pages in ' + out);
