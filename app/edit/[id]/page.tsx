import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import EditPostClient from '../../../components/EditPostClient';
import { getPostById } from '../../../lib/posts';

interface EditPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: EditPageProps): Promise<Metadata> {
  const { id } = await params;
  const post = await getPostById(id);

  return {
    title: post ? `Editing: ${post.title}` : 'Editing',
    description: post ? `Update and optimize article: ${post.title}` : 'Edit blog article',
    alternates: { canonical: `/edit/${id}` },
    robots: { index: false, follow: false }
  };
}

export default async function EditPage({ params }: EditPageProps) {
  const { id } = await params;
  const post = await getPostById(id);
  if (!post) notFound();

  return <EditPostClient post={post} />;
}
