import { Post } from '../types';

export const fallbackPosts: Post[] = [
  {
    _id: '1',
    title: 'Building Scalable React Apps',
    description: 'Learn how to architect large React applications for performance and scale.',
    slug: 'building-scalable-react-apps',
    content:
      '## Why scalability matters\n\nScaling React applications requires a solid understanding of component architecture and state management.',
    author: 'Jane Doe',
    tags: ['React', 'Architecture', 'Frontend'],
    createdAt: new Date().toISOString()
  },
  {
    _id: '2',
    title: 'The Future of Web Development',
    description: 'Exploring the upcoming trends in web development for 2026 and beyond.',
    slug: 'the-future-of-web-development',
    content:
      '## What is changing\n\nThe web is evolving faster than ever. From AI-assisted workflows to edge-first rendering, the landscape is changing.',
    author: 'John Smith',
    tags: ['Web', 'Trends', 'Future'],
    createdAt: new Date(Date.now() - 86400000).toISOString()
  }
];
