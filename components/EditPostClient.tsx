'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { NewPost, Post } from '../types';
import { api } from '../services/api';

const PostForm = dynamic(() => import('./PostForm'), {
  loading: () => <p className="text-sm text-gray-500">Loading editor...</p>
});

interface EditPostClientProps {
  post: Post;
}

const EditPostClient: React.FC<EditPostClientProps> = ({ post }) => {
  const router = useRouter();

  const handleUpdate = async (data: NewPost) => {
    await api.updatePost(post._id, data);
    const nextSlug = data.slug || post.slug;
    router.push(`/post/${encodeURIComponent(nextSlug)}`);
  };

  return <PostForm initialData={post} onSubmit={handleUpdate} onCancel={() => router.push('/')} />;
};

export default EditPostClient;
