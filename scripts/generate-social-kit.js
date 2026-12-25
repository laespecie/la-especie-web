const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const POSTS_DIR = path.join(__dirname, '..', 'content', 'posts');
const DRAFTS_DIR = path.join(__dirname, '..', 'social-drafts');

function escapeXml(unsafe) {
    return String(unsafe || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function wrapText(text, maxCharsPerLine) {
    const words = String(text || '').trim().split(/\s+/);
    const lines = [];
    let currentLine = '';

    for (const word of words) {
        if ((currentLine + ' ' + word).trim().length <= maxCharsPerLine) {
            currentLine = (currentLine + ' ' + word).trim();
        } else {
            if (currentLine) lines.push(currentLine);
            currentLine = word;
        }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
}

function buildHashtags(categories) {
    const base = ['#LaEspecie', '#PeriodismoAnimal', '#Chile', '#Naturaleza'];
    const map = {
        'Nacional': '#ChileActualidad',
        'Internacional': '#MundoAnimal',
        'Ciencia': '#CienciaAnimal',
        'Medioambiente': '#MedioAmbiente',
        'Medio Ambiente': '#MedioAmbiente',
        'Tenencia': '#TenenciaResponsable',
        'Rescatistas': '#RescateAnimal',
        'Ciudadanía': '#DerechosAnimales',
        'Opinión': '#OpinionAnimal'
    };
    const extra = (Array.isArray(categories) ? categories : [categories])
        .map(c => map[c] || `#${String(c || '').replace(/\s+/g, '')}`)
        .filter(Boolean);
    return [...new Set([...base, ...extra])].join(' ');
}

async function generateKit(postFileName) {
    if (!fs.existsSync(DRAFTS_DIR)) {
        fs.mkdirSync(DRAFTS_DIR, { recursive: true });
    }

    const postPath = path.join(POSTS_DIR, postFileName);
    if (!fs.existsSync(postPath)) {
        throw new Error(`No se encontró el archivo: ${postPath}`);
    }

    const post = JSON.parse(fs.readFileSync(postPath, 'utf8'));
    const slug = postFileName.replace(/\.json$/i, '');
    const articleUrl = `https://laespecie.cl/articulo?slug=${slug}`;

    const categories = Array.isArray(post.category) ? post.category : [post.category || 'Actualidad'];
    const categoryLabel = categories.join(' • ').toUpperCase();

    // Resolver imagen de portada local
    const relImage = (post.image || '/logo-share.png').replace(/^\//, '');
    let imagePath = path.join(__dirname, '..', relImage);
    if (!fs.existsSync(imagePath)) {
        imagePath = path.join(__dirname, '..', 'logo-share.png');
    }

    // Dimensiones Instagram Portrait (1080 x 1350)
    const width = 1080;
    const height = 1350;

    // Ajustar líneas del titular
    const titleLines = wrapText(post.title, 28).slice(0, 5);
    const lineHeight = 62;
    const startY = 900 - ((titleLines.length - 1) * 20);

    const titleTspans = titleLines.map((line, i) => {
        const y = startY + i * lineHeight;
        return `<text x="64" y="${y}" font-family="Georgia, 'Times New Roman', serif" font-size="50" font-weight="bold" fill="#FFFFFF">${escapeXml(line)}</text>`;
    }).join('\n');

    const badgeWidth = Math.min(950, Math.max(220, categoryLabel.length * 16 + 48));

    const svgOverlay = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f172a" stop-opacity="0.10"/>
          <stop offset="45%" stop-color="#0f172a" stop-opacity="0.35"/>
          <stop offset="78%" stop-color="#0f172a" stop-opacity="0.90"/>
          <stop offset="100%" stop-color="#090d16" stop-opacity="0.98"/>
        </linearGradient>
      </defs>

      <!-- Degradado oscuro -->
      <rect width="${width}" height="${height}" fill="url(#grad)" />

      <!-- Barra superior verde de marca -->
      <rect x="0" y="0" width="${width}" height="14" fill="#2E7D32" />

      <!-- Badge de categoría -->
      <rect x="64" y="${startY - 92}" width="${badgeWidth}" height="44" rx="8" fill="#2E7D32" />
      <text x="88" y="${startY - 63}" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" letter-spacing="1.5" fill="#FFFFFF">${escapeXml(categoryLabel)}</text>

      <!-- Titular -->
      ${titleTspans}

      <!-- Línea divisoria -->
      <line x1="64" y1="1215" x2="1016" y2="1215" stroke="#334155" stroke-width="2" />

      <!-- Pie de marca -->
      <text x="64" y="1272" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="bold" fill="#FFCB05">LA ESPECIE</text>
      <text x="255" y="1272" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#CBD5E1">|  El Medio de los Animales</text>
      <text x="1016" y="1272" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="22" fill="#94A3B8">laespecie.cl</text>
    </svg>`;

    const outImagePath = path.join(DRAFTS_DIR, `${slug}.jpg`);

    await sharp(imagePath)
        .resize(width, height, { fit: 'cover', position: 'centre' })
        .composite([{ input: Buffer.from(svgOverlay), top: 0, left: 0 }])
        .jpeg({ quality: 92 })
        .toFile(outImagePath);

    const hashtags = buildHashtags(categories);
    const excerpt = (post.excerpt || '').trim();

    const captionInstagram = [
        `🐾 ${post.title}`,
        '',
        excerpt,
        '',
        '👉 Lee la nota completa en laespecie.cl (link en nuestra bio).',
        '',
        hashtags
    ].join('\n');

    const captionFacebook = [
        `🐾 ${post.title}`,
        '',
        excerpt,
        '',
        `👉 Lee la nota completa aquí: ${articleUrl}`,
        '',
        hashtags
    ].join('\n');

    const draftData = {
        slug,
        title: post.title,
        articleUrl,
        imageUrl: `https://laespecie.cl/social-drafts/${slug}.jpg`,
        captionInstagram,
        captionFacebook,
        generatedAt: new Date().toISOString()
    };

    const outJsonPath = path.join(DRAFTS_DIR, `${slug}.json`);
    fs.writeFileSync(outJsonPath, JSON.stringify(draftData, null, 2), 'utf8');

    console.log(`Kit social generado: ${slug}`);
    return draftData;
}

if (require.main === module) {
    const targetFile = process.argv[2];
    if (!targetFile) {
        console.error('Uso: node generate-social-kit.js <archivo.json>');
        process.exit(1);
    }
    generateKit(path.basename(targetFile)).catch(err => {
        console.error(err);
        process.exit(1);
    });
}

module.exports = { generateKit };
