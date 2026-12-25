const fs = require('fs');
const path = require('path');

const DRAFTS_DIR = path.join(__dirname, '..', 'social-drafts');

async function publishToFacebook(pageId, token, imageUrl, message, link) {
    const url = `https://graph.facebook.com/v21.0/${pageId}/photos`;
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            url: imageUrl,
            caption: message,
            published: true,
            access_token: token
        })
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(`Facebook API error: ${JSON.stringify(data)}`);
    }
    return data;
}

async function publishToInstagram(igUserId, token, imageUrl, caption) {
    // 1. Crear contenedor de medios
    const createUrl = `https://graph.facebook.com/v21.0/${igUserId}/media`;
    const createRes = await fetch(createUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            image_url: imageUrl,
            caption: caption,
            access_token: token
        })
    });
    const createData = await createRes.json();
    if (!createRes.ok || !createData.id) {
        throw new Error(`Instagram media container error: ${JSON.stringify(createData)}`);
    }

    // Esperar brevemente a que Meta procese la imagen
    await new Promise(resolve => setTimeout(resolve, 4000));

    // 2. Publicar el contenedor
    const publishUrl = `https://graph.facebook.com/v21.0/${igUserId}/media_publish`;
    const publishRes = await fetch(publishUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            creation_id: createData.id,
            access_token: token
        })
    });
    const publishData = await publishRes.json();
    if (!publishRes.ok) {
        throw new Error(`Instagram publish error: ${JSON.stringify(publishData)}`);
    }
    return publishData;
}

async function main() {
    const slug = process.argv[2];
    if (!slug) {
        console.error('Uso: node publish-to-meta.js <slug>');
        process.exit(1);
    }

    const draftPath = path.join(DRAFTS_DIR, `${slug}.json`);
    if (!fs.existsSync(draftPath)) {
        throw new Error(`No existe borrador para: ${slug}`);
    }

    const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
    const token = process.env.META_ACCESS_TOKEN;
    const fbPageId = process.env.FB_PAGE_ID;
    const igUserId = process.env.IG_USER_ID;

    if (!token) {
        throw new Error('Falta el secret META_ACCESS_TOKEN en GitHub.');
    }

    const results = {};

    if (fbPageId) {
        console.log('Publicando en Facebook...');
        results.facebook = await publishToFacebook(fbPageId, token, draft.imageUrl, draft.captionFacebook, draft.articleUrl);
        console.log('Facebook OK:', results.facebook.id);
    } else {
        console.log('FB_PAGE_ID no configurado; se omite Facebook.');
    }

    if (igUserId) {
        console.log('Publicando en Instagram...');
        results.instagram = await publishToInstagram(igUserId, token, draft.imageUrl, draft.captionInstagram);
        console.log('Instagram OK:', results.instagram.id);
    } else {
        console.log('IG_USER_ID no configurado; se omite Instagram.');
    }

    console.log('Publicación completada:', JSON.stringify(results));
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
