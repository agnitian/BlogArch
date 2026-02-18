'use client';

import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { NewPost, Post, ImageMetadata } from '../types';
import MediaUploader from './MediaUploader';
import { 
  Send, 
  X, 
  AlertCircle, 
  Type, 
  Eye, 
  Edit3, 
  Hash, 
  Search, 
  CheckCircle2, 
  Info,
  Globe,
  Settings
} from 'lucide-react';

const MarkdownRenderer = dynamic(() => import('./MarkdownRenderer'), {
  ssr: false,
  loading: () => <p className="text-sm text-gray-400">Loading preview engine...</p>
});

interface PostFormProps {
  onSubmit: (post: NewPost) => Promise<void>;
  initialData?: Post;
  onCancel: () => void;
}

function toErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err.trim()) return err;

  if (err && typeof err === 'object' && 'message' in err) {
    const maybeMessage = (err as { message?: unknown }).message;
    if (typeof maybeMessage === 'string' && maybeMessage.trim()) return maybeMessage;
  }

  if (typeof Event !== 'undefined' && err instanceof Event) {
    return 'A network/script event interrupted publishing. Please retry.';
  }

  return 'Failed to publish article. Please try again.';
}

const PostForm: React.FC<PostFormProps> = ({ onSubmit, initialData, onCancel }) => {
  const [formData, setFormData] = useState<NewPost>({
    title: '',
    description: '',
    content: '',
    author: '',
    tags: [],
    targetKeyword: ''
  });

  const [activeTab, setActiveTab] = useState<'write' | 'preview'>('write');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');

  // Auto-slug generation
  const slug = useMemo(() => {
    return formData.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }, [formData.title]);

  useEffect(() => {
    if (initialData) {
      const { _id, createdAt, updatedAt, slug, ...rest } = initialData;
      setFormData({ ...rest });
    }
  }, [initialData]);

  const handleImageUploaded = (img: ImageMetadata) => {
    setFormData(prev => ({ ...prev, image: img }));
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      if (!formData.tags.includes(tagInput.trim())) {
        setFormData({ ...formData, tags: [...formData.tags, tagInput.trim()] });
      }
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setFormData({ ...formData, tags: formData.tags.filter(t => t !== tag) });
  };

  const isSEOValid = useMemo(() => {
    // Publish-ready requires title + description; image ALT is recommended but not blocking
    const hasTitle = formData.title.trim().length > 5;
    const hasDescription = formData.description.trim().length > 20;
    return hasTitle && hasDescription;
  }, [formData.title, formData.description]);

  const seoStatus = useMemo(() => {
    const hasTitle = formData.title.trim().length > 5;
    const hasDescription = formData.description.trim().length > 20;
    const imageAltValid = formData.image ? (formData.image.alt || '').trim().length > 3 : true;
    return { hasTitle, hasDescription, imageAltValid };
  }, [formData.title, formData.description, formData.image]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSEOValid) {
      const missing = [];
      if (!seoStatus.hasTitle) missing.push('title (min 6 characters)');
      if (!seoStatus.hasDescription) missing.push('description (min 21 characters)');
      setError(`Please add a ${missing.join(' and ')} before publishing.`);
      return;
    }
    setLoading(true);
    try {
      await onSubmit({ ...formData, slug } as NewPost);
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto pb-12">
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* TOP META BAR: Title & SEO Basics */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 space-y-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-bold text-indigo-600 uppercase tracking-widest flex items-center">
              <Globe className="h-4 w-4 mr-2" /> Content Settings & Metadata
            </h2>
            <button 
              type="button" 
              onClick={onCancel} 
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-700 flex items-center">
                  <Type className="h-4 w-4 mr-2 text-gray-400" /> Article Title
                </label>
                <input
                  type="text"
                  placeholder="The Ultimate Guide to..."
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full text-2xl font-bold rounded-xl border-gray-200 shadow-sm p-4 border focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-gray-300"
                  required
                />
                <div className="flex items-center space-x-2 px-2">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">Slug Preview:</span>
                  <span className="text-[10px] font-mono text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded">/post/{slug || '...'}</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-700 flex items-center justify-between">
                  <span className="flex items-center"><Search className="h-4 w-4 mr-2 text-gray-400" /> Meta Description</span>
                  <span className={`text-[10px] font-bold ${formData.description.length > 155 ? 'text-red-500' : 'text-gray-400'}`}>
                    {formData.description.length}/160
                  </span>
                </label>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Craft a compelling summary to increase your click-through rate from Google results..."
                  className="w-full rounded-xl border-gray-200 shadow-sm p-4 border focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-sm"
                />
                <div className="h-1 w-full bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all ${formData.description.length > 150 ? 'bg-red-500' : formData.description.length > 120 ? 'bg-green-500' : 'bg-indigo-400'}`}
                    style={{ width: `${(formData.description.length / 160) * 100}%` }}
                  ></div>
                </div>
              </div>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-700 flex items-center">
                  <Settings className="h-4 w-4 mr-2 text-gray-400" /> Article Info
                </label>
                <input
                  type="text"
                  placeholder="Author Name"
                  value={formData.author}
                  onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                  className="w-full rounded-xl border-gray-200 shadow-sm p-3 border focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-700 flex items-center">
                  <Hash className="h-4 w-4 mr-2 text-gray-400" /> Tags & Keywords
                </label>
                <input
                  type="text"
                  placeholder="Press Enter to add tags"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleAddTag}
                  className="w-full rounded-xl border-gray-200 shadow-sm p-3 border focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                />
                <div className="flex flex-wrap gap-2 pt-2">
                  {formData.tags.map(tag => (
                    <span key={tag} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                      {tag}
                      <button onClick={() => removeTag(tag)} className="ml-1.5 inline-flex text-gray-400 hover:text-gray-600">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* IMAGE SEO SECTION */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
           <div className="flex items-center mb-6">
              <div className="p-2 bg-indigo-50 rounded-lg mr-3">
                <Search className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Featured Media & Image SEO</h3>
                <p className="text-xs text-gray-500">Search engines cannot interpret images directly. Descriptive ALT text improves discoverability.</p>
              </div>
           </div>
           <MediaUploader onImageUploaded={handleImageUploaded} blogTitle={formData.title} />
        </div>

        {/* MAIN EDITOR & PREVIEW */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden min-h-[600px] flex flex-col">
          <div className="bg-gray-50 px-6 py-3 border-b border-gray-100 flex items-center justify-between sticky top-0 z-10">
            <div className="flex items-center space-x-1">
              <button 
                type="button" 
                onClick={() => setActiveTab('write')}
                className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center transition-all ${activeTab === 'write' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <Edit3 className="h-4 w-4 mr-2" /> WRITE
              </button>
              <button 
                type="button" 
                onClick={() => setActiveTab('preview')}
                className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center transition-all ${activeTab === 'preview' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <Eye className="h-4 w-4 mr-2" /> PREVIEW
              </button>
            </div>
            
            <div className="hidden lg:flex items-center space-x-4 text-xs font-mono text-gray-400">
              <span className="flex items-center"><Info className="h-3 w-3 mr-1" /> Markdown Supported</span>
              <span className="h-4 w-px bg-gray-200"></span>
              <span>{formData.content.split(/\s+/).filter(Boolean).length} Words</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-gray-100 flex-grow">
            {/* Editor Pane */}
            <div className={`${activeTab === 'preview' ? 'hidden lg:block' : 'block'} h-[600px] lg:h-auto`}>
              <textarea
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="Draft your story here... Supports # Headers, **Bold**, and more."
                className="w-full h-full p-8 font-mono text-sm border-none focus:ring-0 outline-none bg-gray-50/30 custom-scrollbar resize-none"
                required
              />
            </div>

            {/* Preview Pane */}
            <div className={`${activeTab === 'write' ? 'hidden lg:block' : 'block'} h-[600px] lg:h-auto overflow-y-auto custom-scrollbar bg-white`}>
              <div className="p-8 lg:p-12 prose prose-slate prose-indigo max-w-none">
                {formData.content ? (
                  <MarkdownRenderer content={formData.content} />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-gray-300 py-20">
                    <Eye className="h-16 w-16 mb-4 opacity-20" />
                    <p className="text-lg font-medium">Your live preview will appear here</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ERROR HANDLING & SUBMISSION */}
        <div className="flex flex-col md:flex-row items-center justify-between bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
           <div className="mb-4 md:mb-0">
              {error && (
                <div className="flex items-center text-red-600 text-sm font-medium animate-pulse">
                  <AlertCircle className="h-4 w-4 mr-2 shrink-0" /> {error}
                </div>
              )}
              {!error && !isSEOValid && (
                <div className="flex items-center text-amber-500 text-sm font-medium">
                  <Info className="h-4 w-4 mr-2 shrink-0" />
                  {seoStatus.hasTitle && !seoStatus.hasDescription && 'Add a longer meta description (min 21 characters).'}
                  {!seoStatus.hasTitle && seoStatus.hasDescription && 'Add a longer title (min 6 characters).'}
                  {!seoStatus.hasTitle && !seoStatus.hasDescription && 'Add a title and meta description to publish.'}
                </div>
              )}
              {!error && isSEOValid && formData.image && !seoStatus.imageAltValid && (
                <div className="flex items-center text-amber-500 text-sm font-medium">
                  <Info className="h-4 w-4 mr-2 shrink-0" /> Pro Tip: Add descriptive ALT text to your featured image.
                </div>
              )}
              {!error && isSEOValid && (!formData.image || seoStatus.imageAltValid) && (
                <div className="flex items-center text-green-600 text-sm font-medium">
                  <CheckCircle2 className="h-4 w-4 mr-2 shrink-0" /> SEO Checklist Complete! Ready to publish.
                </div>
              )}
           </div>

           <div className="flex items-center space-x-4">
              <button 
                type="button" 
                onClick={onCancel} 
                className="px-6 py-2.5 text-gray-500 font-bold hover:text-gray-700 transition-colors"
              >
                Discard
              </button>
              <button 
                type="submit" 
                disabled={loading}
                className={`px-10 py-3 rounded-xl font-bold flex items-center transition-all shadow-lg ${isSEOValid ? 'bg-indigo-600 text-white shadow-indigo-200 hover:bg-indigo-700 hover:-translate-y-0.5' : 'bg-gray-100 text-gray-400 cursor-not-allowed shadow-none'}`}
              >
                {loading ? 'Publishing...' : <><Send className="h-5 w-5 mr-2" /> Publish Article</>}
              </button>
           </div>
        </div>
      </form>
    </div>
  );
};

export default PostForm;
