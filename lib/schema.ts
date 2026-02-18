import type { Post } from '../types';
import { SITE_NAME, SITE_DESCRIPTION, absoluteUrl, authorPath, postDescription, toAbsoluteImageUrl } from './seo';

export const WEBSITE_ID = `${absoluteUrl('/')}#website`;
export const ORGANIZATION_ID = `${absoluteUrl('/')}#organization`;

type SchemaNode = Record<string, unknown>;

export function buildOrganizationSchema(): SchemaNode {
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE_NAME,
    url: absoluteUrl('/')
  };
}

export function buildWebSiteSchema(): SchemaNode {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: absoluteUrl('/'),
    publisher: {
      '@id': ORGANIZATION_ID
    }
  };
}

export function buildPersonSchema(authorName: string): SchemaNode {
  return {
    '@type': 'Person',
    '@id': `${absoluteUrl(authorPath(authorName))}#person`,
    name: authorName,
    url: absoluteUrl(authorPath(authorName))
  };
}

export function buildBreadcrumbSchema(items: Array<{ name: string; item: string }>): SchemaNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      item: absoluteUrl(entry.item)
    }))
  };
}

export function buildFaqSchema(faqItems: Array<{ question: string; answer: string }>): SchemaNode {
  return {
    '@type': 'FAQPage',
    mainEntity: faqItems.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer
      }
    }))
  };
}

export function buildBlogPostingSchema(post: Post): SchemaNode {
  const description = postDescription(post);
  const image = toAbsoluteImageUrl(post.image?.url);
  const authorUrl = absoluteUrl(authorPath(post.author));
  const postUrl = absoluteUrl(`/post/${post.slug}`);

  return {
    '@type': 'BlogPosting',
    '@id': `${postUrl}#article`,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl
    },
    headline: post.title,
    description,
    datePublished: post.createdAt,
    dateModified: post.updatedAt || post.createdAt,
    author: {
      '@id': `${authorUrl}#person`
    },
    publisher: {
      '@id': ORGANIZATION_ID
    },
    image: image ? [image] : undefined,
    articleSection: post.tags,
    keywords: post.tags.join(', ')
  };
}

export function buildAuthorPageSchema(authorName: string, postCount: number): SchemaNode {
  const authorProfile = absoluteUrl(authorPath(authorName));
  return {
    '@type': 'ProfilePage',
    '@id': `${authorProfile}#profile`,
    url: authorProfile,
    name: `${authorName} Articles`,
    description: `${postCount} published article${postCount === 1 ? '' : 's'} by ${authorName}.`,
    mainEntity: {
      '@id': `${authorProfile}#person`
    }
  };
}

export function buildSchemaGraph(nodes: SchemaNode[]) {
  return {
    '@context': 'https://schema.org',
    '@graph': nodes.filter(Boolean)
  };
}
