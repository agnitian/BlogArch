'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Upload, Link as LinkIcon, X, CheckCircle2, Loader2, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { ImageMetadata } from '../types';

interface MediaUploaderProps {
  onImageUploaded: (data: ImageMetadata) => void;
  blogTitle: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
let backendUploadUnavailable = false;

const canUseBackendUpload = () => API_BASE.length > 0 && !backendUploadUnavailable;

const MediaUploader: React.FC<MediaUploaderProps> = ({ onImageUploaded, blogTitle }) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'url'>('upload');
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  
  // Metadata state
  const [altText, setAltText] = useState('');
  const [caption, setCaption] = useState('');
  const [imgDims, setImgDims] = useState({ width: 0, height: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const latestAltRef = useRef(altText);
  const latestCaptionRef = useRef(caption);

  const normalizeUrl = (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) return '';
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  };

  const isValidUrl = (input: string) => {
    try {
      new URL(input);
      return true;
    } catch {
      return false;
    }
  };

  // Reset state when switching tabs
  useEffect(() => {
    setError(null);
  }, [activeTab]);

  useEffect(() => {
    latestAltRef.current = altText;
    latestCaptionRef.current = caption;
  }, [altText, caption]);

  useEffect(() => {
    if (!preview) return;
    const title = blogTitle.trim();
    if (!title) return;
    if (altText.trim().length === 0) {
      setAltText(title);
      updateParent(preview, imgDims.width, imgDims.height, title, caption);
    }
  }, [blogTitle, preview, altText, imgDims.width, imgDims.height, caption]);

  const updateParent = (url: string, w: number, h: number, alt: string, cap: string) => {
    onImageUploaded({
      url,
      width: w,
      height: h,
      alt: alt || blogTitle,
      caption: cap
    });
  };

  const handleReset = () => {
    setPreview(null);
    setUrlInput('');
    setError(null);
    setAltText('');
    setCaption('');
    setImgDims({ width: 0, height: 0 });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // --- LOCAL UPLOAD LOGIC ---
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);

    // 1. Client Preview (Immediate Feedback)
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      const img = new Image();
      img.onload = () => {
        const nextAlt = latestAltRef.current.trim() || blogTitle;
        if (nextAlt && latestAltRef.current.trim().length === 0) {
          setAltText(nextAlt);
        }
        setPreview(result);
        setImgDims({ width: img.width, height: img.height });
        updateParent(result, img.width, img.height, nextAlt, latestCaptionRef.current);

        if (!canUseBackendUpload()) {
          setLoading(false);
          return;
        }

        // 2. Server Upload (Persistence)
        const formData = new FormData();
        formData.append('image', file);
        formData.append('title', blogTitle);
        
        fetch(`${API_BASE}/api/upload`, { method: 'POST', body: formData })
          .then(res => res.ok ? res.json() : null)
          .then(data => {
            if (data) {
              const altNow = latestAltRef.current.trim() || blogTitle;
              setPreview(data.url);
              updateParent(data.url, data.width, data.height, altNow, latestCaptionRef.current);
            }
          })
          .catch(() => {
            backendUploadUnavailable = true;
            // Backend upload is optional; local preview is already attached.
          })
          .finally(() => setLoading(false));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  // --- URL FETCH LOGIC (RESET & IMPROVED) ---
  const handleUrlSubmit = async (e?: React.SyntheticEvent) => {
    if (e) e.preventDefault();
    const rawUrl = normalizeUrl(urlInput);
    if (!rawUrl) return;
    if (!isValidUrl(rawUrl)) {
      setError("Please enter a valid image URL.");
      return;
    }

    setLoading(true);
    setError(null);

    // Step 1: Try the Backend Proxy
    // We prefer this because it creates a permanent copy of the image and fixes sizing.
    if (canUseBackendUpload()) {
      try {
        const res = await fetch(`${API_BASE}/api/upload-url`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: rawUrl, title: blogTitle })
        });

        if (!res.ok) {
          throw new Error(`Backend Error ${res.status}`);
        }

        const data = await res.json();
        const nextAlt = latestAltRef.current.trim() || blogTitle;
        if (nextAlt && latestAltRef.current.trim().length === 0) {
          setAltText(nextAlt);
        }
        setPreview(data.url);
        setImgDims({ width: data.width, height: data.height });
        updateParent(data.url, data.width, data.height, nextAlt, latestCaptionRef.current);
        setLoading(false);
        return;
      } catch {
        backendUploadUnavailable = true;
      }
    }

    // Step 2: Fallback to Direct Hotlinking
    // If the server fails (e.g., Google/Pinterest blocks bots), we just try to load it in the browser.
    const img = new Image();

    // Safety timeout in case the browser hangs on the image
    const timeoutId = setTimeout(() => {
      setLoading(false);
      setError("Connection timed out. The image host might be blocking access.");
      img.src = ""; // Stop loading
    }, 8000);

    img.onload = () => {
      clearTimeout(timeoutId);
      const nextAlt = latestAltRef.current.trim() || blogTitle;
      if (nextAlt && latestAltRef.current.trim().length === 0) {
        setAltText(nextAlt);
      }
      setPreview(rawUrl); // Use original URL
      setImgDims({ width: img.width, height: img.height });
      updateParent(rawUrl, img.width, img.height, nextAlt, latestCaptionRef.current);
      setLoading(false);
    };

    img.onerror = () => {
      clearTimeout(timeoutId);
      setLoading(false);
      setError("Unable to load image. It may be broken, private, or blocking external access.");
    };

    // Important: We do NOT set crossOrigin="anonymous" here because
    // many simple image hosts (like Google TBN) do not send CORS headers,
    // and asking for them causes the load to fail.
    img.src = rawUrl;
  };

  const handleMetaChange = (newAlt: string, newCap: string) => {
    setAltText(newAlt);
    setCaption(newCap);
    if (preview) {
      updateParent(preview, imgDims.width, imgDims.height, newAlt, newCap);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm transition-all hover:shadow-md">
      
      {/* 1. SUCCESS STATE (PREVIEW) */}
      {preview ? (
        <div className="p-6 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row gap-6">
            <div className="relative group shrink-0 self-start">
              <div className="w-full sm:w-64 aspect-video rounded-lg overflow-hidden bg-gray-100 ring-1 ring-gray-200">
                <img 
                  src={preview} 
                  alt="Preview" 
                  className="w-full h-full object-cover" 
                />
              </div>
              <button 
                onClick={handleReset}
                type="button"
                className="absolute -top-2 -right-2 bg-white text-gray-500 hover:text-red-600 p-1.5 rounded-full shadow-md border border-gray-200 opacity-0 group-hover:opacity-100 transition-all hover:scale-110"
                title="Remove Image"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-grow space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">
                    Alt Text <span className="text-gray-400 font-normal normal-case">(Recommended)</span>
                  </label>
                  <input 
                    type="text" 
                    value={altText}
                    onChange={(e) => handleMetaChange(e.target.value, caption)}
                    placeholder="Describe this image for search engines..."
                    className="w-full text-sm border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">
                    Caption <span className="text-gray-400 font-normal normal-case">(Optional)</span>
                  </label>
                  <input 
                    type="text" 
                    value={caption}
                    onChange={(e) => handleMetaChange(altText, e.target.value)}
                    placeholder="Photo by..."
                    className="w-full text-sm border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                  />
                </div>
              </div>
              
              <div className="flex items-center text-xs text-green-700 bg-green-50 px-3 py-2.5 rounded-lg border border-green-100">
                <CheckCircle2 className="h-4 w-4 mr-2 flex-shrink-0" />
                <span>
                  Image attached successfully. 
                  <span className="ml-1 opacity-75">{imgDims.width}px x {imgDims.height}px</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 2. INPUT STATE */
        <div className="p-6">
          <div className="flex gap-4 mb-6 border-b border-gray-100 pb-1">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`pb-3 text-sm font-semibold transition-all relative ${activeTab === 'upload' ? 'text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <Upload className="h-4 w-4 inline-block mr-2 mb-0.5" /> 
              Upload File
              {activeTab === 'upload' && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600 rounded-t-full" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('url')}
              className={`pb-3 text-sm font-semibold transition-all relative ${activeTab === 'url' ? 'text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <LinkIcon className="h-4 w-4 inline-block mr-2 mb-0.5" /> 
              Fetch from URL
              {activeTab === 'url' && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600 rounded-t-full" />}
            </button>
          </div>

          <div className="min-h-[160px] flex flex-col items-center justify-center">
            {activeTab === 'upload' ? (
              <label className="w-full h-40 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl cursor-pointer bg-gray-50 hover:bg-gray-100 hover:border-indigo-400 transition-all group">
                {loading ? (
                   <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
                ) : (
                  <>
                    <div className="p-2 bg-white rounded-lg shadow-sm mb-2 group-hover:scale-110 transition-transform">
                      <ImageIcon className="h-6 w-6 text-indigo-500" />
                    </div>
                    <span className="text-sm font-medium text-gray-700">Click to upload image</span>
                    <span className="text-xs text-gray-500 mt-1">JPG, PNG, WEBP, GIF</span>
                  </>
                )}
                <input 
                  ref={fileInputRef} 
                  type="file" 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleFileChange} 
                  disabled={loading}
                />
              </label>
            ) : (
              <div className="w-full max-w-lg">
                <div className="relative group">
                   <input 
                    type="url" 
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleUrlSubmit(e);
                      }
                    }}
                    placeholder="Paste image link (https://...)"
                    className="w-full pl-10 pr-12 py-3.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm shadow-sm transition-all"
                    autoFocus
                  />
                  <LinkIcon className="absolute left-3.5 top-3.5 h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                  
                  {loading && (
                    <div className="absolute right-3.5 top-3.5">
                      <Loader2 className="h-5 w-5 text-indigo-600 animate-spin" />
                    </div>
                  )}
                </div>
                
                <div className="mt-4 flex justify-end">
                   <button 
                    type="button" 
                    onClick={() => handleUrlSubmit()}
                    disabled={loading || !urlInput}
                    className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow active:scale-95"
                  >
                    {loading ? 'Fetching...' : 'Add Image'}
                  </button>
                </div>
              </div>
            )}
            
            {error && (
              <div className="mt-4 w-full flex items-start text-red-600 bg-red-50 px-4 py-3 rounded-lg text-sm border border-red-100 animate-in slide-in-from-top-1">
                <AlertCircle className="h-5 w-5 mr-2 shrink-0 mt-0.5" />
                <span className="flex-grow">{error}</span>
                <button onClick={() => setError(null)} className="ml-2 text-red-400 hover:text-red-700">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaUploader;
