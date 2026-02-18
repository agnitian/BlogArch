import { Post } from '../types';
import http from 'node:http';
import https from 'node:https';
import { API_BASE_URL } from './config';
import { fallbackPosts } from './fallback-posts';
import { slugifyEntity } from './seo';

const API_FETCH_TIMEOUT_MS = Number(process.env.API_FETCH_TIMEOUT_MS || 4000);

async function safeJson<T>(url: string): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;

    const done = (value: T | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    try {
      const target = new URL(url);
      const client = target.protocol === 'https:' ? https : http;
      const req = client.request(
        target,
        {
          method: 'GET',
          headers: { Accept: 'application/json' }
        },
        (res) => {
          const status = res.statusCode || 0;
          if (status < 200 || status >= 300) {
            res.resume();
            done(null);
            return;
          }

          let raw = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            raw += chunk;
          });
          res.on('end', () => {
            try {
              done(JSON.parse(raw) as T);
            } catch {
              done(null);
            }
          });
        }
      );

      req.on('error', () => done(null));
      req.setTimeout(API_FETCH_TIMEOUT_MS, () => {
        req.destroy();
        done(null);
      });
      req.end();
    } catch {
      done(null);
    }
  });
}

export async function getPosts(): Promise<Post[]> {
  const posts = await safeJson<Post[]>(`${API_BASE_URL}/api/posts`);

  if (!posts || posts.length === 0) return fallbackPosts;
  return posts;
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  const post = await safeJson<Post>(`${API_BASE_URL}/api/posts/slug/${encodeURIComponent(slug)}`);

  if (post) return post;
  return fallbackPosts.find((item) => item.slug === slug) || null;
}

export async function getPostById(id: string): Promise<Post | null> {
  const post = await safeJson<Post>(`${API_BASE_URL}/api/posts/${encodeURIComponent(id)}`);

  if (post) return post;
  return fallbackPosts.find((item) => item._id === id) || null;
}

export interface AuthorProfile {
  name: string;
  slug: string;
  posts: Post[];
  postCount: number;
  updatedAt: string;
}

function normalizeByAuthor(posts: Post[]) {
  const buckets = new Map<string, { name: string; posts: Post[] }>();

  for (const post of posts) {
    const slug = slugifyEntity(post.author);
    const existing = buckets.get(slug);
    if (existing) {
      existing.posts.push(post);
      continue;
    }

    buckets.set(slug, { name: post.author, posts: [post] });
  }

  return buckets;
}

export function getAuthorsFromPosts(posts: Post[]): AuthorProfile[] {
  const authorMap = normalizeByAuthor(posts);
  const authors: AuthorProfile[] = [];

  for (const [slug, entry] of authorMap.entries()) {
    const sortedPosts = [...entry.posts].sort(
      (a, b) =>
        new Date(b.updatedAt || b.createdAt).getTime() -
        new Date(a.updatedAt || a.createdAt).getTime()
    );

    authors.push({
      slug,
      name: entry.name,
      posts: sortedPosts,
      postCount: sortedPosts.length,
      updatedAt: sortedPosts[0]?.updatedAt || sortedPosts[0]?.createdAt || new Date().toISOString()
    });
  }

  return authors.sort((a, b) => b.postCount - a.postCount || a.name.localeCompare(b.name));
}

export async function getAuthors(): Promise<AuthorProfile[]> {
  const posts = await getPosts();
  return getAuthorsFromPosts(posts);
}

export async function getAuthorBySlug(slug: string): Promise<AuthorProfile | null> {
  const authors = await getAuthors();
  return authors.find((author) => author.slug === slug) || null;
}
