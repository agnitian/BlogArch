
import React from 'react';
import { Post } from '../types';
import PostCard from './PostCard';

interface PostListProps {
  posts: Post[];
  onDelete: (id: string) => void;
  onEdit: (post: Post) => void;
  onView: (post: Post) => void; // Added missing onView callback
}

const PostList: React.FC<PostListProps> = ({ posts, onDelete, onEdit, onView }) => {
  if (posts.length === 0) {
    return (
      <div className="text-center py-20 bg-white rounded-xl border-2 border-dashed border-gray-200">
        <p className="text-gray-500 text-lg">No posts yet. Start by creating one!</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {posts.map((post) => (
        <PostCard 
          key={post._id} 
          post={post} 
          onDelete={onDelete} 
          onEdit={onEdit} 
          onView={onView} // Passed onView to PostCard
        />
      ))}
    </div>
  );
};

export default PostList;
