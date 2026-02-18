import type { Metadata } from 'next';
import type { Post } from '../types';
import { SITE_URL } from './config';

export const SITE_NAME = 'Modern Blog Architect';
export const SITE_DESCRIPTION = 'A modern technical blog built for speed, crawlability, and rich search results.';

function trimSlash(value: string) {
  return value.replace(/\/$/, '');
}

function ensureLeadingSlash(value: string) {
  return value.startsWith('/') ? value : `/${value}`;
}

export function absoluteUrl(pathOrUrl: string) {
  try {
    return new URL(pathOrUrl).toString();
  } catch {
    return new URL(ensureLeadingSlash(pathOrUrl), `${trimSlash(SITE_URL)}/`).toString();
  }
}

export function canonicalUrl(pathname: string) {
  return absoluteUrl(pathname);
}

export function toAbsoluteImageUrl(url?: string) {
  if (!url) return undefined;
  return absoluteUrl(url);
}

export function slugifyEntity(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function authorPath(authorName: string) {
  return `/author/${slugifyEntity(authorName)}`;
}

export function postDescription(post: Pick<Post, 'description' | 'content'>, fallback = SITE_DESCRIPTION) {
  const source = post.description?.trim() || post.content?.trim() || fallback;
  return source.slice(0, 160);
}

export function buildPostMetadata(post: Post): Metadata {
  const canonical = canonicalUrl(`/post/${post.slug}`);
  const description = postDescription(post);
  const image = toAbsoluteImageUrl(post.image?.url);
  const keywords = post.targetKeyword ? [post.targetKeyword, ...post.tags] : post.tags;

  return {
    title: post.title,
    description,
    alternates: { canonical },
    keywords,
    openGraph: {
      type: 'article',
      url: canonical,
      siteName: SITE_NAME,
      title: post.title,
      description,
      images: image ? [{ url: image, alt: post.image?.alt || post.title }] : undefined,
      publishedTime: post.createdAt,
      modifiedTime: post.updatedAt || post.createdAt,
      authors: [post.author],
      tags: post.tags
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title: post.title,
      description,
      images: image ? [image] : undefined
    }
  };
}

export function buildAuthorMetadata(authorName: string, postCount: number, slug: string): Metadata {
  const title = `${authorName} Articles`;
  const description = `${postCount} published article${postCount === 1 ? '' : 's'} by ${authorName}.`;
  const canonical = canonicalUrl(`/author/${slug}`);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'profile',
      url: canonical,
      siteName: SITE_NAME,
      title,
      description
    },
    twitter: {
      card: 'summary',
      title,
      description
    }
  };
}
