import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, User } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import OptimizedImage from '../../../components/OptimizedImage';
import SchemaWrapper from '../../../components/SchemaWrapper';
import TableOfContents from '../../../components/TableOfContents';
import {
  createHeadingIdResolver,
  extractFaq,
  extractHeadings,
  textFromChildren
} from '../../../components/markdownSeo';
import {
  buildBlogPostingSchema,
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildOrganizationSchema,
  buildPersonSchema,
  buildSchemaGraph,
  buildWebSiteSchema
} from '../../../lib/schema';
import { authorPath, buildPostMetadata } from '../../../lib/seo';
import { getPostBySlug } from '../../../lib/posts';

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    return {
      title: 'Post Not Found',
      robots: { index: false, follow: false }
    };
  }

  return buildPostMetadata(post);
}

export default async function PostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const faqItems = extractFaq(post.content);
  const tocHeadings = extractHeadings(post.content, { minLevel: 1, maxLevel: 3 });
  const resolveHeadingId = createHeadingIdResolver(tocHeadings);

  const schemaNodes: Array<Record<string, unknown>> = [
    buildWebSiteSchema(),
    buildOrganizationSchema(),
    buildPersonSchema(post.author),
    buildBreadcrumbSchema([
      { name: 'Home', item: '/' },
      { name: post.title, item: `/post/${post.slug}` }
    ]),
    buildBlogPostingSchema(post)
  ];

  if (faqItems.length > 0) {
    schemaNodes.push(buildFaqSchema(faqItems));
  }

  return (
    <>
      <SchemaWrapper data={buildSchemaGraph(schemaNodes)} />

      <Link
        href="/"
        className="mb-8 inline-flex items-center text-indigo-600 hover:text-indigo-800 font-medium transition-colors group"
      >
        <ArrowLeft className="h-4 w-4 mr-2 transition-transform group-hover:-translate-x-1" />
        Back to articles
      </Link>

      <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-8" aria-label="Article layout">
        <article className="bg-white rounded-2xl shadow-xl shadow-gray-200/50 border border-gray-100 overflow-hidden">
          {post.image && (
            <figure className="m-0">
              <OptimizedImage
                src={post.image.url}
                alt={post.image.alt || post.title}
                width={post.image.width || 1200}
                height={post.image.height || 630}
                priority
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 1100px"
                className="w-full h-auto object-cover max-h-[500px]"
              />
              {post.image.caption && (
                <figcaption className="p-4 bg-gray-50 text-sm text-gray-500 italic text-center border-b border-gray-100">
                  {post.image.caption}
                </figcaption>
              )}
            </figure>
          )}

          <div className="p-8 md:p-12">
            <header className="mb-10 pb-6 border-b border-gray-100">
              <h1 className="text-4xl font-extrabold text-gray-900 mb-6 leading-tight tracking-tight">{post.title}</h1>
              <div className="flex items-center space-x-6 text-gray-500">
                <div className="flex items-center">
                  <User className="h-5 w-5 mr-2 text-indigo-500" />
                  <Link href={authorPath(post.author)} className="font-semibold text-gray-900 hover:text-indigo-700">
                    {post.author}
                  </Link>
                </div>
                <div className="flex items-center">
                  <Calendar className="h-5 w-5 mr-2" />
                  <time dateTime={post.createdAt}>
                    {new Date(post.createdAt).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </time>
                </div>
              </div>
            </header>

            <section aria-labelledby="article-content">
              <h2 id="article-content" className="sr-only">
                Article Content
              </h2>

              <div className="prose prose-indigo prose-lg max-w-none text-gray-800 leading-relaxed prose-headings:font-bold prose-a:text-indigo-600 prose-img:rounded-xl">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ children }) => {
                      const text = textFromChildren(children);
                      return <h2 id={resolveHeadingId(1, text || 'section')}>{children}</h2>;
                    },
                    h2: ({ children }) => {
                      const text = textFromChildren(children);
                      return <h2 id={resolveHeadingId(2, text || 'section')}>{children}</h2>;
                    },
                    h3: ({ children }) => {
                      const text = textFromChildren(children);
                      return <h3 id={resolveHeadingId(3, text || 'section')}>{children}</h3>;
                    },
                    img: ({ node, ...props }) => (
                      <OptimizedImage
                        src={String(props.src || '')}
                        alt={props.alt || 'Article image'}
                        width={1200}
                        height={675}
                        loading="lazy"
                        sizes="(max-width: 1024px) 100vw, 1024px"
                        className="rounded-xl shadow-md mx-auto w-full h-auto"
                      />
                    )
                  }}
                >
                  {post.content}
                </ReactMarkdown>
              </div>
            </section>

            <div className="mt-12 pt-8 border-t border-gray-100 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span key={tag} className="px-4 py-1.5 bg-gray-100 text-gray-600 text-sm font-bold rounded-full">
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        </article>

        <TableOfContents headings={tocHeadings} />
      </section>
    </>
  );
}
