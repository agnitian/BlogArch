import React from 'react';
import Link from 'next/link';
import { Calendar, User, Tag, Edit2 } from 'lucide-react';
import { Post } from '../types';
import OptimizedImage from './OptimizedImage';
import { authorPath } from '../lib/seo';

interface PostCardLinkProps {
  post: Post;
  priority?: boolean;
}

const PostCardLink: React.FC<PostCardLinkProps> = ({ post, priority = false }) => {
  const formattedDate = new Date(post.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const imageAlt = post.image?.alt || post.title;
  const imageUrl =
    post.image?.url ||
    'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80';

  return (
    <article className="bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow overflow-hidden group flex flex-col h-full">
      <Link href={`/post/${post.slug}`} className="relative w-full aspect-[16/9] bg-gray-100 overflow-hidden cursor-pointer">
        <OptimizedImage
          src={imageUrl}
          alt={imageAlt}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          loading={priority ? undefined : 'lazy'}
          priority={priority}
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </Link>

      <div className="p-6 flex flex-col flex-grow">
        <div className="flex justify-between items-start mb-4">
          <div className="flex flex-wrap gap-2">
            {post.tags.slice(0, 2).map((tag) => (
              <span key={tag} className="px-2 py-1 bg-indigo-50 text-indigo-700 text-xs font-medium rounded-full flex items-center">
                <Tag className="h-3 w-3 mr-1" />
                {tag}
              </span>
            ))}
          </div>
          <Link
            href={`/edit/${post._id}`}
            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
            aria-label={`Edit ${post.title}`}
          >
            <Edit2 className="h-4 w-4" />
          </Link>
        </div>

        <Link href={`/post/${post.slug}`} className="text-xl font-bold text-gray-900 mb-2 line-clamp-2 hover:text-indigo-600">
          {post.title}
        </Link>

        <p className="text-gray-600 text-sm mb-6 line-clamp-2 flex-grow">
          {post.description || post.content.substring(0, 120)}
        </p>

        <div className="flex items-center justify-between pt-4 border-t border-gray-50 mt-auto">
          <div className="flex items-center text-xs text-gray-500">
            <User className="h-3.5 w-3.5 mr-1" />
            <Link href={authorPath(post.author)} className="hover:text-indigo-700">
              {post.author}
            </Link>
          </div>
          <div className="flex items-center text-xs text-gray-500">
            <Calendar className="h-3.5 w-3.5 mr-1" />
            {formattedDate}
          </div>
        </div>
      </div>
    </article>
  );
};

export default PostCardLink;
