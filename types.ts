
export interface ImageMetadata {
  url: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
}

export interface Post {
  _id: string;
  title: string;
  description: string; // Used as meta description
  content: string; // Stores Markdown
  author: string;
  tags: string[];
  image?: ImageMetadata;
  slug: string;
  targetKeyword?: string;
  createdAt: string;
  updatedAt?: string;
}

export type NewPost = Omit<Post, '_id' | 'createdAt' | 'updatedAt' | 'slug'> & {
  slug?: string;
};
