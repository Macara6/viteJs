



export function buildPageUrls(nextUrl, pageSize, total) {
    const totalPages = Math.ceil(total / pageSize);
    const base = new URL(nextUrl, window.location.href);
    const urls = [];

    if (base.searchParams.has('offset')) {
        for (let p = 1; p < totalPages; p++) {
            const u = new URL(base);
            u.searchParams.set('offset', String(p * pageSize));
            urls.push(u.toString());
        }
        return urls;
    }

    if (base.searchParams.has('page')) {
        for (let p = 2; p <= totalPages; p++) {
            const u = new URL(base);
            u.searchParams.set('page', String(p));
            urls.push(u.toString());
        }
        return urls;
    }

    return null;
}

export function dedupe(items) {
    const map = new Map();
    for (const item of items) map.set(item.id ?? JSON.stringify(item), item);
    return [...map.values()];
}