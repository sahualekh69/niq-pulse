import React, { useState } from 'react';
import {
  FlaskConical,
  Heart,
  Eye,
  MessageCircle,
  Plus,
  Trash2,
  Save,
  RotateCcw,
} from 'lucide-react';
import type { UserProfile, VirtualStudioItem } from '../types/niq';
import { Avatar } from './Avatar';
import { formatCompactNumber, NIQ_AVATAR_PRESETS, NIQ_MEDIA_PRESETS } from '../lib/media';
import {
  createVirtualStudioItem,
  deleteVirtualStudioItem,
  updateVirtualStudioItem,
} from '../services/niqService';

interface VirtualStudioViewProps {
  me: UserProfile;
  items: VirtualStudioItem[];
}

export const VirtualStudioView: React.FC<VirtualStudioViewProps> = ({ me, items }) => {
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id || null);
  const [demoUsername, setDemoUsername] = useState('studio.demo');
  const [demoDisplayName, setDemoDisplayName] = useState('Virtual Creator');
  const [demoBio, setDemoBio] = useState('Simulated demo showcase inside NIQ Virtual Studio.');
  const [demoAvatar, setDemoAvatar] = useState(NIQ_AVATAR_PRESETS[0]);
  const [virtualFollowers, setVirtualFollowers] = useState(128400);
  const [virtualFollowing, setVirtualFollowing] = useState(342);
  const [virtualPostsCount, setVirtualPostsCount] = useState(48);
  const [demoPostCaption, setDemoPostCaption] = useState(
    'Mockup preview: test how viral engagement looks without touching real NIQ stats.'
  );
  const [demoPostMediaUrl, setDemoPostMediaUrl] = useState(NIQ_MEDIA_PRESETS[0].url);
  const [virtualLikes, setVirtualLikes] = useState(24500);
  const [virtualViews, setVirtualViews] = useState(189000);
  const [virtualComments, setVirtualComments] = useState(640);
  const [saving, setSaving] = useState(false);

  const loadPreset = (item: VirtualStudioItem) => {
    setSelectedId(item.id);
    setDemoUsername(item.demoUsername);
    setDemoDisplayName(item.demoDisplayName);
    setDemoBio(item.demoBio);
    setDemoAvatar(item.demoAvatar || NIQ_AVATAR_PRESETS[0]);
    setVirtualFollowers(item.virtualFollowers);
    setVirtualFollowing(item.virtualFollowing);
    setVirtualPostsCount(item.virtualPostsCount);
    setDemoPostCaption(item.demoPostCaption);
    setDemoPostMediaUrl(item.demoPostMediaUrl || NIQ_MEDIA_PRESETS[0].url);
    setVirtualLikes(item.virtualLikes);
    setVirtualViews(item.virtualViews);
    setVirtualComments(item.virtualComments);
  };

  const resetToNew = () => {
    setSelectedId(null);
    setDemoUsername('studio.demo');
    setDemoDisplayName('Virtual Creator');
    setDemoBio('Simulated demo showcase inside NIQ Virtual Studio.');
    setDemoAvatar(NIQ_AVATAR_PRESETS[1]);
    setVirtualFollowers(50000);
    setVirtualFollowing(180);
    setVirtualPostsCount(24);
    setDemoPostCaption('Demo campaign preview with customizable virtual counters.');
    setDemoPostMediaUrl(NIQ_MEDIA_PRESETS[2].url);
    setVirtualLikes(12400);
    setVirtualViews(94000);
    setVirtualComments(310);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      demoUsername,
      demoDisplayName,
      demoBio,
      demoAvatar,
      virtualFollowers,
      virtualFollowing,
      virtualPostsCount,
      demoPostCaption,
      demoPostMediaUrl,
      virtualLikes,
      virtualViews,
      virtualComments,
    };
    try {
      if (selectedId) {
        await updateVirtualStudioItem(selectedId, payload);
      } else {
        const id = await createVirtualStudioItem(me.uid, payload);
        setSelectedId(id);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="py-6 px-4 sm:px-0 space-y-6 pb-12">
      {/* Explicit Isolation Banner */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
        <FlaskConical className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-sm font-bold text-amber-600 dark:text-amber-400">
            Virtual Stats Studio · Simulated Demo Sandbox
          </p>
          <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
            Every follower count, like, and view here is 100% Virtual Demo data. These counters are strictly isolated from real NIQ profiles and never affect actual platform statistics.
          </p>
        </div>
      </div>

      {/* Saved Virtual Scenarios Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={resetToNew}
          className="px-3.5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Virtual Demo</span>
        </button>
        {items.map((item) => (
          <div key={item.id} className="inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => loadPreset(item)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                selectedId === item.id
                  ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
            >
              @{item.demoUsername} (Virtual)
            </button>
            <button
              type="button"
              onClick={() => {
                void deleteVirtualStudioItem(item.id);
                if (selectedId === item.id) setSelectedId(null);
              }}
              aria-label="Delete virtual demo"
              className="p-2 rounded-lg text-zinc-400 hover:text-rose-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Live Demo Preview Card */}
        <div className="rounded-3xl border border-amber-500/30 bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="px-4 py-2.5 bg-amber-500/15 border-b border-amber-500/20 flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-300">
            <span>VIRTUAL DEMO PREVIEW</span>
            <span>SIMULATED STATS</span>
          </div>

          <div className="p-5 space-y-5">
            {/* Simulated Profile Header */}
            <div className="flex items-center gap-4">
              <Avatar src={demoAvatar} username={demoUsername} size="lg" ring />
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-base truncate">@{demoUsername}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {demoDisplayName} · Virtual Demo Profile
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center py-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 tabular-nums">
              <div>
                <p className="font-display text-lg font-bold">{formatCompactNumber(virtualPostsCount)}</p>
                <p className="text-[11px] text-zinc-500">Demo Posts</p>
              </div>
              <div>
                <p className="font-display text-lg font-bold text-amber-600 dark:text-amber-400">
                  {formatCompactNumber(virtualFollowers)}
                </p>
                <p className="text-[11px] text-zinc-500">Virtual Followers</p>
              </div>
              <div>
                <p className="font-display text-lg font-bold">{formatCompactNumber(virtualFollowing)}</p>
                <p className="text-[11px] text-zinc-500">Virtual Following</p>
              </div>
            </div>

            {demoBio && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400">{demoBio}</p>
            )}

            {/* Simulated Demo Post */}
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="aspect-[4/3] bg-zinc-950 relative">
                <img
                  src={demoPostMediaUrl}
                  alt="Virtual demo preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-black/75 text-amber-300 text-[11px] font-semibold">
                  DEMO CONTENT
                </div>
              </div>
              <div className="p-3.5 space-y-2">
                <div className="flex items-center gap-5 text-xs font-semibold tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-rose-500">
                    <Heart className="w-4 h-4 fill-rose-500" />
                    {formatCompactNumber(virtualLikes)} virtual likes
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                    <Eye className="w-4 h-4" />
                    {formatCompactNumber(virtualViews)} virtual views
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-zinc-500">
                    <MessageCircle className="w-4 h-4" />
                    {formatCompactNumber(virtualComments)}
                  </span>
                </div>
                <p className="text-xs text-zinc-700 dark:text-zinc-300">{demoPostCaption}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Customizer Controls */}
        <form
          onSubmit={handleSave}
          className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold">Customize Virtual Counters</h3>
            <button
              type="button"
              onClick={resetToNew}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Demo Username</label>
              <input
                type="text"
                value={demoUsername}
                onChange={(e) => setDemoUsername(e.target.value)}
                maxLength={30}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Demo Name</label>
              <input
                type="text"
                value={demoDisplayName}
                onChange={(e) => setDemoDisplayName(e.target.value)}
                maxLength={60}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">Virtual Followers</span>
                <div className="flex items-center gap-1.5">
                  {[1000, 10000, 1000000].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => setVirtualFollowers((v) => Math.min(1_000_000_000, v + inc))}
                      className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[11px] font-mono tabular-nums"
                    >
                      +{formatCompactNumber(inc)}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min={0}
                max={1000000000}
                value={virtualFollowers}
                onChange={(e) => setVirtualFollowers(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">Virtual Following</label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={virtualFollowing}
                  onChange={(e) => setVirtualFollowing(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">Demo Posts Count</label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={virtualPostsCount}
                  onChange={(e) => setVirtualPostsCount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">Virtual Likes</label>
                <input
                  type="number"
                  min={0}
                  max={1000000000}
                  value={virtualLikes}
                  onChange={(e) => setVirtualLikes(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">Virtual Views</label>
                <input
                  type="number"
                  min={0}
                  max={1000000000}
                  value={virtualViews}
                  onChange={(e) => setVirtualViews(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">Virtual Comments</label>
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  value={virtualComments}
                  onChange={(e) => setVirtualComments(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm font-mono tabular-nums"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">Demo Post Visual</label>
            <div className="flex items-center gap-2">
              {NIQ_MEDIA_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDemoPostMediaUrl(p.url)}
                  className={`w-12 h-12 rounded-xl overflow-hidden border-2 ${
                    demoPostMediaUrl === p.url ? 'border-amber-500' : 'border-transparent'
                  }`}
                >
                  <img src={p.url} alt={p.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Demo Post Caption</label>
            <textarea
              rows={2}
              value={demoPostCaption}
              onChange={(e) => setDemoPostCaption(e.target.value)}
              maxLength={500}
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Demo...' : selectedId ? 'Update Virtual Demo' : 'Save Virtual Demo'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
