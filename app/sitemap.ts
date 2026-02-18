import type { MetadataRoute } from 'next';
import { SITE_URL } from '../lib/config';
import { getAuthorsFromPosts, getPosts } from '../lib/posts';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPosts();
  const authors = getAuthorsFromPosts(posts);

  const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${SITE_URL}/post/${post.slug}`,
    lastModified: post.updatedAt || post.createdAt,
    changeFrequency: 'weekly',
    priority: 0.8
  }));

  const authorEntries: MetadataRoute.Sitemap = authors.map((author) => ({
    url: `${SITE_URL}/author/${author.slug}`,
    lastModified: author.updatedAt,
    changeFrequency: 'weekly',
    priority: 0.6
  }));

  return [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'daily',
      priority: 1.0
    },
    ...postEntries,
    ...authorEntries
  ];
}
