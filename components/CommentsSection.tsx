import React from 'react';

const CommentsSection: React.FC = () => {
  return (
    <section className="mt-12 border-t border-gray-100 pt-8" aria-label="Comments">
      <h2 className="text-2xl font-bold text-gray-900 mb-3">Comments</h2>
      <p className="text-sm text-gray-500">
        Comments are loaded lazily to keep above-the-fold content fast for Core Web Vitals.
      </p>
      <div className="mt-4 rounded-xl border border-dashed border-gray-300 p-6 text-sm text-gray-500">
        No comments yet.
      </div>
    </section>
  );
};

export default CommentsSection;
