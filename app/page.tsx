import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import SchemaWrapper from '../components/SchemaWrapper';
import PostCardLink from '../components/PostCardLink';
import { getPosts } from '../lib/posts';
import { buildSchemaGraph, buildOrganizationSchema, buildWebSiteSchema } from '../lib/schema';
import { SITE_NAME, canonicalUrl } from '../lib/seo';

export const metadata: Metadata = {
  title: 'Latest Articles',
  description:
    'Modern Insights for Developers: high-performance articles on software architecture, frontend trends, and backend scalability.',
  alternates: {
    canonical: canonicalUrl('/')
  },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: `Latest Articles | ${SITE_NAME}`,
    description:
      'Modern Insights for Developers: high-performance articles on software architecture, frontend trends, and backend scalability.',
    url: canonicalUrl('/')
  },
  twitter: {
    card: 'summary',
    title: `Latest Articles | ${SITE_NAME}`,
    description:
      'Modern Insights for Developers: high-performance articles on software architecture, frontend trends, and backend scalability.'
  }
};

export default async function HomePage() {
  const posts = await getPosts();

  return (
    <div className="max-w-7xl mx-auto">
      <SchemaWrapper data={buildSchemaGraph([buildWebSiteSchema(), buildOrganizationSchema()])} />

      <section className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Latest Articles</h1>
          <p className="mt-2 text-sm text-gray-600">Curated technical content from industry experts.</p>
        </div>
        <Link
          href="/create"
          className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:-translate-y-0.5 transition-all font-bold"
        >
          <Plus className="h-5 w-5 mr-2" />
          New Article
        </Link>
      </section>

      {posts.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-xl border-2 border-dashed border-gray-200">
          <p className="text-gray-500 text-lg">No posts yet. Start by creating one.</p>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post, index) => (
            <PostCardLink key={post._id} post={post} priority={index === 0} />
          ))}
        </section>
      )}
    </div>
  );
}
