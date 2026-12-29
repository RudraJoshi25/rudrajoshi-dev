/* Card pictures and loops, imported so the build gives them hashed names that can be cached for good. */
const files = import.meta.glob<string>('./*.{webp,mp4}', { eager: true, query: '?url', import: 'default' });
export const art = (id: string, ext: 'webp' | 'mp4' = 'webp') => files[`./${id}.${ext}`];
