const fs = require('fs');
const path = require('path');

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

module.exports = (req, res) => {
    try {
        const rootDir = process.cwd();
        const htmlPath = path.join(rootDir, 'articulo.html');
        let html = fs.readFileSync(htmlPath, 'utf8');

        const slug = (req.query && (req.query.slug || req.query.id)) || '';
        const cleanSlug = String(slug).replace(/[^a-zA-Z0-9_-]/g, '');

        let title = 'Artículo | La Especie';
        let description = 'Portal periodístico y comunitario dedicado a la protección animal, ecología y bienestar.';
        let imageUrl = 'https://laespecie.cl/logo-share.png';
        let canonicalUrl = 'https://laespecie.cl/articulo';

        if (cleanSlug) {
            canonicalUrl = `https://laespecie.cl/articulo?slug=${encodeURIComponent(cleanSlug)}`;
            const postPath = path.join(rootDir, 'content', 'posts', `${cleanSlug}.json`);
            if (fs.existsSync(postPath)) {
                const post = JSON.parse(fs.readFileSync(postPath, 'utf8'));
                if (post.title) title = `${post.title} | La Especie`;
                if (post.excerpt) description = post.excerpt;
                if (post.image) {
                    imageUrl = post.image.startsWith('http')
                        ? post.image
                        : `https://laespecie.cl/${post.image.replace(/^\//, '')}`;
                }
            }
        }

        const ogTags = `
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="La Especie">
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:image" content="${escapeHtml(imageUrl)}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    <meta name="twitter:image" content="${escapeHtml(imageUrl)}">`;

        html = html.replace(/<title>.*?<\/title>/i, `<title>${escapeHtml(title)}</title>${ogTags}`);

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
        res.status(200).send(html);
    } catch (err) {
        console.error('Error en /api/articulo:', err);
        res.status(500).send('Error al cargar el artículo');
    }
};
