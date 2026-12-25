const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');
const POSTS_DIR = path.join(ROOT_DIR, 'content', 'posts');
const SITEMAP_PATH = path.join(ROOT_DIR, 'sitemap.xml');
const BASE_URL = 'https://laespecie.cl';

const STATIC_PAGES = [
    { loc: '/', changefreq: 'daily', priority: '1.0' },
    { loc: '/quienes-somos', changefreq: 'monthly', priority: '0.7' },
    { loc: '/equipo-editorial', changefreq: 'monthly', priority: '0.7' },
    { loc: '/borisefigueroa', changefreq: 'weekly', priority: '0.7' },
    { loc: '/contacto', changefreq: 'monthly', priority: '0.6' },
    { loc: '/alianzas-donaciones', changefreq: 'monthly', priority: '0.6' },
    { loc: '/auspiciar-boletin', changefreq: 'monthly', priority: '0.5' },
    { loc: '/tarifas-publicitarias', changefreq: 'monthly', priority: '0.5' }
];

function escapeXml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function formatDate(dateStr) {
    if (!dateStr) return new Date().toISOString().split('T')[0];
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
    return d.toISOString().split('T')[0];
}

function generateSitemap() {
    const today = new Date().toISOString().split('T')[0];
    const urls = [];

    for (const page of STATIC_PAGES) {
        urls.push({
            loc: `${BASE_URL}${page.loc}`,
            lastmod: today,
            changefreq: page.changefreq,
            priority: page.priority
        });
    }

    if (fs.existsSync(POSTS_DIR)) {
        const files = fs.readdirSync(POSTS_DIR)
            .filter(f => f.endsWith('.json'))
            .sort()
            .reverse();

        for (const file of files) {
            const slug = file.replace(/\.json$/i, '');
            let lastmod = today;
            try {
                const post = JSON.parse(fs.readFileSync(path.join(POSTS_DIR, file), 'utf8'));
                lastmod = formatDate(post.date);
            } catch (e) {
                // fallback a fecha de hoy
            }
            urls.push({
                loc: `${BASE_URL}/articulo?slug=${encodeURIComponent(slug)}`,
                lastmod,
                changefreq: 'monthly',
                priority: '0.8'
            });
        }
    }

    const xmlItems = urls.map(u => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlItems}
</urlset>
`;

    fs.writeFileSync(SITEMAP_PATH, xml, 'utf8');
    console.log(`sitemap.xml generado con ${urls.length} URLs.`);
}

generateSitemap();
