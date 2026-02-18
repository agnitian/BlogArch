import type { Metadata } from 'next';
import CreatePostClient from '../../components/CreatePostClient';

export const metadata: Metadata = {
  title: 'Draft New Article',
  description: 'Create and publish a new technical article for the community.',
  alternates: { canonical: '/create' },
  robots: { index: false, follow: false }
};

export default function CreatePage() {
  return <CreatePostClient />;
}
