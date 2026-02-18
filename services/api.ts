import { Post, NewPost } from '../types';

const STORAGE_KEY = 'blog_posts_db';
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
let backendUnavailable = false;

// Helper to simulate network latency for local fallback
const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));

const getInitialPosts = (): Post[] => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) return JSON.parse(stored);

  const initial: Post[] = [
    {
      _id: '1',
      title: 'Building Scalable React Apps',
      description: 'Learn how to architect large React applications for performance and scale.',
      slug: 'building-scalable-react-apps',
      content: 'Scaling React applications requires a solid understanding of component architecture and state management...',
      author: 'Jane Doe',
      tags: ['React', 'Architecture', 'Frontend'],
      createdAt: new Date().toISOString()
    },
    {
      _id: '2',
      title: 'The Future of Web Development',
      description: 'Exploring the upcoming trends in web development for 2025 and beyond.',
      slug: 'the-future-of-web-development',
      content: 'The web is evolving faster than ever. From Web3 to AI-driven interfaces, the landscape is changing...',
      author: 'John Smith',
      tags: ['Web', 'Trends', 'Future'],
      createdAt: new Date(Date.now() - 86400000).toISOString()
    }
  ];

  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
};

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  if (backendUnavailable) {
    throw new Error('Backend unavailable');
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {})
      }
    });
  } catch (err) {
    backendUnavailable = true;
    throw err;
  }

  if (!res.ok) {
    throw new Error(`API request failed (${res.status})`);
  }

  return res.json() as Promise<T>;
}

function generateSlug(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export const api = {
  getPosts: async (): Promise<Post[]> => {
    try {
      const remotePosts = await requestJson<Post[]>('/api/posts');
      if (remotePosts.length > 0) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(remotePosts));
        return remotePosts;
      }

      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) return JSON.parse(stored);
      return remotePosts;
    } catch {
      await delay(500);
      return getInitialPosts();
    }
  },

  getPost: async (id: string): Promise<Post | undefined> => {
    try {
      return await requestJson<Post>(`/api/posts/${id}`);
    } catch {
      await delay(300);
      const posts = getInitialPosts();
      return posts.find((p) => p._id === id);
    }
  },

  getPostBySlug: async (slug: string): Promise<Post | undefined> => {
    try {
      return await requestJson<Post>(`/api/posts/slug/${slug}`);
    } catch {
      await delay(250);
      const posts = getInitialPosts();
      return posts.find((p) => p.slug === slug);
    }
  },

  createPost: async (newPost: NewPost): Promise<Post> => {
    const payload = {
      ...newPost,
      slug: newPost.slug || generateSlug(newPost.title)
    };

    try {
      return await requestJson<Post>('/api/posts', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    } catch {
      await delay(600);
      const posts = getInitialPosts();
      const created: Post = {
        ...(payload as Omit<Post, '_id' | 'createdAt'>),
        _id: Math.random().toString(36).slice(2, 11),
        createdAt: new Date().toISOString()
      };
      const updated = [created, ...posts];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return created;
    }
  },

  updatePost: async (id: string, updates: Partial<NewPost>): Promise<Post | null> => {
    const payload = {
      ...updates,
      ...(updates.title ? { slug: generateSlug(updates.title) } : {})
    };

    try {
      return await requestJson<Post>(`/api/posts/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    } catch {
      await delay(600);
      const posts = getInitialPosts();
      const index = posts.findIndex((p) => p._id === id);
      if (index === -1) return null;

      posts[index] = { ...posts[index], ...payload, updatedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
      return posts[index];
    }
  },

  deletePost: async (id: string): Promise<boolean> => {
    try {
      await requestJson<{ success: boolean }>(`/api/posts/${id}`, { method: 'DELETE' });
      return true;
    } catch {
      await delay(400);
      const posts = getInitialPosts();
      const filtered = posts.filter((p) => p._id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
      return true;
    }
  }
};
