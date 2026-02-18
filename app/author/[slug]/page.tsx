import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PostCardLink from '../../../components/PostCardLink';
import SchemaWrapper from '../../../components/SchemaWrapper';
import {
  buildAuthorPageSchema,
  buildBreadcrumbSchema,
  buildOrganizationSchema,
  buildPersonSchema,
  buildSchemaGraph,
  buildWebSiteSchema
} from '../../../lib/schema';
import { buildAuthorMetadata } from '../../../lib/seo';
import { getAuthorBySlug } from '../../../lib/posts';

interface AuthorPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const author = await getAuthorBySlug(slug);

  if (!author) {
    return {
      title: 'Author Not Found',
      robots: { index: false, follow: false }
    };
  }

  return buildAuthorMetadata(author.name, author.postCount, author.slug);
}

export default async function AuthorPage({ params }: AuthorPageProps) {
  const { slug } = await params;
  const author = await getAuthorBySlug(slug);
  if (!author) notFound();

  return (
    <div className="max-w-7xl mx-auto">
      <SchemaWrapper
        data={buildSchemaGraph([
          buildWebSiteSchema(),
          buildOrganizationSchema(),
          buildPersonSchema(author.name),
          buildAuthorPageSchema(author.name, author.postCount),
          buildBreadcrumbSchema([
            { name: 'Home', item: '/' },
            { name: author.name, item: `/author/${author.slug}` }
          ])
        ])}
      />

      <header className="mb-8">
        <Link href="/" className="text-sm text-indigo-600 hover:text-indigo-800 font-medium">
          Back to articles
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight mt-3">{author.name}</h1>
        <p className="mt-2 text-sm text-gray-600">
          {author.postCount} published article{author.postCount === 1 ? '' : 's'}.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-label={`${author.name} articles`}>
        {author.posts.map((post, index) => (
          <PostCardLink key={post._id} post={post} priority={index === 0} />
        ))}
      </section>
    </div>
  );
}
