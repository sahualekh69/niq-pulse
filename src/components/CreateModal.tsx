import React, { useState } from 'react';
import { X, Upload, Film, Image as ImageIcon, Sparkles, Clock, AlertCircle, Link2 } from 'lucide-react';
import type { UserProfile } from '../types/niq';
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  NIQ_MEDIA_PRESETS,
  NIQ_REEL_PRESETS,
  uploadMediaFile,
} from '../lib/media';
import { createPost, createReel, createStory } from '../services/niqService';

interface CreateModalProps {
  me: UserProfile;
  initialMode?: 'post' | 'story' | 'reel';
  onClose: () => void;
  onCreated: (mode: 'post' | 'story' | 'reel') => void;
}

const CATEGORIES = ['Photography', 'Design', 'Music', 'Lifestyle', 'Architecture', 'Film'];

export const CreateModal: React.FC<CreateModalProps> = ({
  me,
  initialMode = 'post',
  onClose,
  onCreated,
}) => {
  const [mode, setMode] = useState<'post' | 'story' | 'reel'>(initialMode);
  const [mediaUrl, setMediaUrl] = useState(
    initialMode === 'reel' ? NIQ_REEL_PRESETS[0].videoUrl : NIQ_MEDIA_PRESETS[0].url
  );
  const [posterUrl, setPosterUrl] = useState(NIQ_REEL_PRESETS[0].posterUrl);
  const [mediaType, setMediaType] = useState<'image' | 'video'>(
    initialMode === 'reel' ? 'video' : 'image'
  );
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('Photography');
  const [overlayText, setOverlayText] = useState('');
  const [audioTrack, setAudioTrack] = useState(NIQ_REEL_PRESETS[0].audioTrack);
  const [ytInput, setYtInput] = useState('');
  const [resolvingYt, setResolvingYt] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const ytPreviewId = mode === 'reel' ? extractYouTubeVideoId(mediaUrl) : null;

  const handleModeChange = (next: 'post' | 'story' | 'reel') => {
    setMode(next);
    setError('');
    if (next === 'reel') {
      setMediaUrl(NIQ_REEL_PRESETS[0].videoUrl);
      setPosterUrl(NIQ_REEL_PRESETS[0].posterUrl);
      setAudioTrack(NIQ_REEL_PRESETS[0].audioTrack);
      setMediaType('video');
    } else {
      setMediaUrl(NIQ_MEDIA_PRESETS[0].url);
      setMediaType('image');
    }
  };

  const handleImportYouTubeShort = async () => {
    setError('');
    const directId = extractYouTubeVideoId(ytInput);
    if (!directId) {
      setError('Paste a valid YouTube Shorts link (e.g. https://youtube.com/shorts/...).');
      return;
    }
    setResolvingYt(true);
    try {
      const resp = await fetch(`/api/youtube/resolve?url=${encodeURIComponent(ytInput.trim())}`);
      if (resp.ok) {
        const meta = (await resp.json()) as {
          shortsUrl: string;
          title: string;
          channelName: string;
          thumbnailUrl: string;
        };
        setMediaUrl(meta.shortsUrl);
        setPosterUrl(meta.thumbnailUrl);
        setMediaType('video');
        if (!caption.trim()) setCaption(meta.title);
        setAudioTrack(`YouTube Shorts · ${meta.channelName}`);
      } else {
        setMediaUrl(`https://www.youtube.com/shorts/${directId}`);
        setPosterUrl(`https://i.ytimg.com/vi/${directId}/hqdefault.jpg`);
        setMediaType('video');
        setAudioTrack('YouTube Shorts Audio');
      }
    } catch {
      setMediaUrl(`https://www.youtube.com/shorts/${directId}`);
      setPosterUrl(`https://i.ytimg.com/vi/${directId}/hqdefault.jpg`);
      setMediaType('video');
      setAudioTrack('YouTube Shorts Audio');
    } finally {
      setResolvingYt(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file);
      if (mode === 'reel' && uploaded.mediaType !== 'video') {
        throw new Error('Reels require a video file (MP4, WEBM, or MOV).');
      }
      setMediaUrl(uploaded.url);
      setMediaType(uploaded.mediaType);
      if (uploaded.mediaType === 'video') {
        setPosterUrl('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'post') {
        await createPost({
          author: me,
          mediaUrl,
          mediaType,
          caption,
          location,
          category,
        });
      } else if (mode === 'story') {
        await createStory({
          author: me,
          mediaUrl,
          mediaType,
          overlayText,
        });
      } else {
        await createReel({
          author: me,
          videoUrl: mediaUrl,
          posterUrl,
          caption,
          audioTrack,
        });
      }
      onCreated(mode);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-xl bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="font-display text-lg font-bold">Create on NIQ Pulse</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Segmented Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => handleModeChange('post')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'post'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Post</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('story')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'story'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>24h Story</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('reel')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'reel'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Reel</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-500/10 border border-rose-500/20 px-4 py-3 text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* YouTube Shorts Importer when in Reel mode */}
          {mode === 'reel' && (
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={ytInput}
                  onChange={(e) => setYtInput(e.target.value)}
                  placeholder="Paste YouTube Shorts link (youtube.com/shorts/...)"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <button
                type="button"
                onClick={handleImportYouTubeShort}
                disabled={resolvingYt || !ytInput.trim()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {resolvingYt ? 'Loading...' : 'Load YT Short'}
              </button>
            </div>
          )}

          {/* Media Preview & Upload */}
          <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-950 relative">
            <div className="aspect-[16/10] w-full flex items-center justify-center bg-black">
              {ytPreviewId ? (
                <iframe
                  src={getYouTubeEmbedUrl(ytPreviewId)}
                  title="YouTube Short preview"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : mediaType === 'video' ? (
                <video
                  src={mediaUrl}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Media preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div className="p-3 bg-zinc-50 dark:bg-zinc-900/90 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium cursor-pointer hover:opacity-90 transition-opacity">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploading
                    ? 'Uploading...'
                    : mode === 'reel'
                      ? 'Upload video'
                      : 'Upload photo or video'}
                </span>
                <input
                  type="file"
                  accept={mode === 'reel' ? 'video/*' : 'image/*,video/*'}
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[11px] text-zinc-500 inline-flex items-center gap-1 mr-1">
                  <Sparkles className="w-3 h-3" />
                  Presets:
                </span>
                {mode === 'reel'
                  ? NIQ_REEL_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setMediaUrl(p.videoUrl);
                          setPosterUrl(p.posterUrl);
                          setAudioTrack(p.audioTrack);
                          setMediaType('video');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap ${
                          mediaUrl === p.videoUrl
                            ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                            : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))
                  : NIQ_MEDIA_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setMediaUrl(p.url);
                          setMediaType('image');
                          setCategory(p.category);
                        }}
                        className={`w-8 h-8 rounded-lg overflow-hidden border-2 shrink-0 ${
                          mediaUrl === p.url ? 'border-rose-500' : 'border-transparent'
                        }`}
                        title={p.label}
                      >
                        <img
                          src={p.url}
                          alt={p.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
              </div>
            </div>
          </div>

          {mode === 'story' ? (
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Story text overlay (expires automatically in 24h)
              </label>
              <input
                type="text"
                value={overlayText}
                onChange={(e) => setOverlayText(e.target.value)}
                maxLength={200}
                placeholder="Add a short note on your story..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Caption
                </label>
                <textarea
                  rows={3}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={2200}
                  placeholder="Write a caption for your audience..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                />
              </div>

              {mode === 'post' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Location
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      maxLength={100}
                      placeholder="Tokyo, Kyoto, Studio..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Audio track label
                  </label>
                  <input
                    type="text"
                    value={audioTrack}
                    onChange={(e) => setAudioTrack(e.target.value)}
                    maxLength={100}
                    placeholder="Original Audio"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
                  />
                </div>
              )}
            </>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploading || !mediaUrl}
              className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Publishing...'
                : mode === 'post'
                  ? 'Share Post'
                  : mode === 'story'
                    ? 'Share Story'
                    : 'Publish Reel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
