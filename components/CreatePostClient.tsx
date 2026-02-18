'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { NewPost } from '../types';
import { api } from '../services/api';

const PostForm = dynamic(() => import('./PostForm'), {
  loading: () => <p className="text-sm text-gray-500">Loading editor...</p>
});

const CreatePostClient: React.FC = () => {
  const router = useRouter();

  const handleCreate = async (data: NewPost) => {
    const created = await api.createPost(data);
    if (!created?.slug) {
      throw new Error('Post was created, but no slug was returned.');
    }
    router.push(`/post/${encodeURIComponent(created.slug)}`);
  };

  return <PostForm onSubmit={handleCreate} onCancel={() => router.push('/')} />;
};

export default CreatePostClient;
