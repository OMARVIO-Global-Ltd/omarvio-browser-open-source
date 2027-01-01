/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Tab } from '../types/browser';
import {
  X,
  Plus,
  Globe,
  MoreVertical,
  Search,
  LayoutGrid,
  Ghost,
  FolderPlus,
  FolderMinus,
  ChevronDown,
  ChevronRight,
  Edit3,
  Copy,
  Check,
  Layers,
  Zap,
  Moon,
  ArrowLeft,
  Shield,
  Clock,
  Briefcase,
  List,
} from 'lucide-react';
import { useLanguage } from '../engine/i18n';
import { useBackLayer } from '../engine/browserHistory';

export interface TabGroupMeta {
  groupId: string;
  groupName: string;
  groupColor: string;
  tabs: Tab[];
}

type TabViewMode = 'list' | 'grid' | 'cards';

const GROUP_COLOR_MAP: Record<
  string,
  { border: string; headerBg: string; dot: string; badge: string; ring: string }
> = {
  cyan: {
    border: 'border-cyan-500/45',
    headerBg: 'bg-cyan-50 dark:bg-cyan-950/55',
    dot: 'bg-cyan-500 dark:bg-cyan-400',
    badge: 'text-cyan-700 dark:text-cyan-300 bg-cyan-500/15 border-cyan-500/30',
    ring: 'ring-cyan-400',
  },
  emerald: {
    border: 'border-emerald-500/45',
    headerBg: 'bg-emerald-50 dark:bg-emerald-950/55',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    badge: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    ring: 'ring-emerald-400',
  },
  amber: {
    border: 'border-amber-500/45',
    headerBg: 'bg-amber-50 dark:bg-amber-950/50',
    dot: 'bg-amber-500 dark:bg-amber-400',
    badge: 'text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/30',
    ring: 'ring-amber-400',
  },
  violet: {
    border: 'border-violet-500/45',
    headerBg: 'bg-violet-50 dark:bg-violet-950/55',
    dot: 'bg-violet-500 dark:bg-violet-400',
    badge: 'text-violet-700 dark:text-violet-300 bg-violet-500/15 border-violet-500/30',
    ring: 'ring-violet-400',
  },
  rose: {
    border: 'border-rose-500/45',
    headerBg: 'bg-rose-50 dark:bg-rose-950/50',
    dot: 'bg-rose-500 dark:bg-rose-400',
    badge: 'text-rose-700 dark:text-rose-300 bg-rose-500/15 border-rose-500/30',
    ring: 'ring-rose-400',
  },
};

const getGroupPalette = (color?: string) =>
  GROUP_COLOR_MAP[color || 'cyan'] || GROUP_COLOR_MAP.cyan;

function extractCardHost(rawUrl: string): string {
  if (!rawUrl) return 'omarvio://home';
  if (rawUrl.startsWith('search:')) return 'OMARVIO Search';
  try {
    return new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`).hostname.replace(
      /^www\./i,
      ''
    );
  } catch {
    return rawUrl;
  }
}

interface TabSwitcherModalProps {
  isOpen: boolean;
  tabs: Tab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onCloseModal: () => void;
  onCloseAllTabs?: () => void;
  onNewIncognitoTab?: () => void;
  onGroupTabs?: (sourceTabId: string, targetTabId: string) => void;
  onAddTabToNewGroup?: (tabId: string, groupName?: string) => void;
  onAssignTabToGroup?: (tabId: string, groupId: string, groupName: string, groupColor?: string) => void;
  onRemoveTabFromGroup?: (tabId: string) => void;
  onRenameGroup?: (groupId: string, newName: string) => void;
  onCloseGroup?: (groupId: string) => void;
  onNewTabInGroup?: (groupId: string, groupName: string, groupColor?: string) => void;
  onDuplicateTab?: (tabId: string) => void;
  onSleepTab?: (tabId: string) => void;
  onSetTabWorkspace?: (tabId: string, workspace?: Tab['workspace']) => void;
  onSetTabExpiry?: (tabId: string, expiresAt?: number) => void;
}

export const TabSwitcherModal: React.FC<TabSwitcherModalProps> = ({
  isOpen,
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onCloseModal,
  onCloseAllTabs,
  onNewIncognitoTab,
  onGroupTabs,
  onAddTabToNewGroup,
  onAssignTabToGroup,
  onRemoveTabFromGroup,
  onRenameGroup,
  onCloseGroup,
  onNewTabInGroup,
  onDuplicateTab,
  onSleepTab,
  onSetTabWorkspace,
  onSetTabExpiry,
}) => {
  const { t, tx } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [workspaceFilter, setWorkspaceFilter] = useState<'all' | 'work' | 'study' | 'media' | 'burn'>('all');
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [viewMode, setViewMode] = useState<TabViewMode>(() => {
    try {
      const saved = localStorage.getItem('omarvio_tab_view_mode');
      if (saved === 'list' || saved === 'grid' || saved === 'cards') return saved;
      return 'list';
    } catch {
      return 'list';
    }
  });

  // Drag-and-drop state
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const [dragOverGroupId, setDragOverGroupId] = useState<string | null>(null);
  const [dragOverUngrouped, setDragOverUngrouped] = useState(false);

  // Touch swipe-to-dismiss card state
  const [swipeState, setSwipeState] = useState<{
    tabId: string;
    startX: number;
    startY: number;
    dx: number;
    isHorizontal: boolean | null;
  } | null>(null);

  // Group expand/collapse & rename state
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState('');

  // Per-tab context menu state
  const [contextMenuTabId, setContextMenuTabId] = useState<string | null>(null);

  // Register hardware/gesture Back handlers for nested Tab Switcher layers (LIFO)
  useBackLayer(
    isOpen && Boolean(contextMenuTabId),
    () => setContextMenuTabId(null),
    'tab-switcher-context'
  );
  useBackLayer(
    isOpen && showHeaderMenu,
    () => setShowHeaderMenu(false),
    'tab-switcher-header-menu'
  );
  useBackLayer(
    isOpen && Boolean(editingGroupId),
    () => setEditingGroupId(null),
    'tab-switcher-rename'
  );

  // Auto-collapse inactive Tab Groups when the user switches to a different browser session
  const lastSessionTabIdRef = useRef<string>(activeTabId);

  useEffect(() => {
    const activeTabObj = tabs.find((tab) => tab.id === activeTabId);
    const activeGroupId = activeTabObj?.groupId || null;
    const sessionChanged = lastSessionTabIdRef.current !== activeTabId;

    if (sessionChanged || isOpen) {
      lastSessionTabIdRef.current = activeTabId;
      setCollapsedGroups((prev) => {
        const next: Record<string, boolean> = {};
        let hasChanges = false;
        const distinctGroupIds = new Set<string>();
        tabs.forEach((tab) => {
          if (tab.groupId) distinctGroupIds.add(tab.groupId);
        });

        distinctGroupIds.forEach((gId) => {
          if (gId === activeGroupId) {
            next[gId] = false;
          } else {
            next[gId] = sessionChanged ? true : prev[gId] !== undefined ? prev[gId] : true;
          }
          if (next[gId] !== prev[gId]) {
            hasChanges = true;
          }
        });

        return hasChanges ? next : prev;
      });
    }
  }, [activeTabId, isOpen, tabs]);

  const handleSetViewMode = (mode: TabViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('omarvio_tab_view_mode', mode);
    } catch {}
  };

  if (!isOpen) return null;

  const filteredTabs = tabs.filter((tab) => {
    const matchesWs = workspaceFilter === 'all' || tab.workspace === workspaceFilter;
    if (!matchesWs) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      tab.title.toLowerCase().includes(q) ||
      tab.url.toLowerCase().includes(q) ||
      (tab.groupName && tab.groupName.toLowerCase().includes(q)) ||
      (tab.workspace && tab.workspace.toLowerCase().includes(q))
    );
  });

  // Build ordered groups and ungrouped tabs
  const groupMap = new Map<string, TabGroupMeta>();
  const ungroupedTabs: Tab[] = [];

  filteredTabs.forEach((tab) => {
    if (tab.groupId) {
      const existing = groupMap.get(tab.groupId);
      if (existing) {
        existing.tabs.push(tab);
      } else {
        groupMap.set(tab.groupId, {
          groupId: tab.groupId,
          groupName: tab.groupName || tx('Tab Group', 'ট্যাব গ্রুপ'),
          groupColor: tab.groupColor || 'cyan',
          tabs: [tab],
        });
      }
    } else {
      ungroupedTabs.push(tab);
    }
  });

  const groups = Array.from(groupMap.values());
  const allGroupsForMenu = (() => {
    const m = new Map<string, { groupId: string; groupName: string; groupColor: string }>();
    tabs.forEach((tab) => {
      if (tab.groupId && !m.has(tab.groupId)) {
        m.set(tab.groupId, {
          groupId: tab.groupId,
          groupName: tab.groupName || tx('Tab Group', 'ট্যাব গ্রুপ'),
          groupColor: tab.groupColor || 'cyan',
        });
      }
    });
    return Array.from(m.values());
  })();

  const clearDragState = () => {
    setDraggingTabId(null);
    setDragOverTabId(null);
    setDragOverGroupId(null);
    setDragOverUngrouped(false);
  };

  const handleDropOnTab = (e: React.DragEvent, targetTabId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceId = draggingTabId || e.dataTransfer.getData('text/plain');
    clearDragState();
    if (!sourceId || sourceId === targetTabId) return;
    onGroupTabs?.(sourceId, targetTabId);
  };

  const handleDropOnGroup = (e: React.DragEvent, group: TabGroupMeta) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceId = draggingTabId || e.dataTransfer.getData('text/plain');
    clearDragState();
    if (!sourceId) return;
    onAssignTabToGroup?.(sourceId, group.groupId, group.groupName, group.groupColor);
  };

  const handleDropOnUngrouped = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceId = draggingTabId || e.dataTransfer.getData('text/plain');
    clearDragState();
    if (!sourceId) return;
    onRemoveTabFromGroup?.(sourceId);
  };

  const contextTab = contextMenuTabId
    ? tabs.find((tab) => tab.id === contextMenuTabId) || null
    : null;

  const renderTabCard = (tab: Tab, index: number, totalInList: number) => {
    const isActive = tab.id === activeTabId;
    const isHomeTab = !tab.url;
    const isDragging = draggingTabId === tab.id;
    const isDropTarget = dragOverTabId === tab.id && draggingTabId !== tab.id;
    const palette = tab.groupId ? getGroupPalette(tab.groupColor) : null;
    const isCardStack = viewMode === 'cards';
    const isCompactList = viewMode === 'list';
    const hostLabel = extractCardHost(tab.url);

    const activeSwipeDx = swipeState?.tabId === tab.id && swipeState.isHorizontal ? swipeState.dx : 0;
    const swipeOpacity = activeSwipeDx !== 0 ? Math.max(0.25, 1 - Math.abs(activeSwipeDx) / 240) : 1;

    if (isCompactList) {
      return (
        <div
          key={tab.id}
          draggable
          onDragStart={(e) => {
            setDraggingTabId(tab.id);
            e.dataTransfer.effectAllowed = 'move';
            try {
              e.dataTransfer.setData('text/plain', tab.id);
            } catch {}
          }}
          onDragEnd={clearDragState}
          onDragOver={(e) => {
            if (draggingTabId && draggingTabId !== tab.id) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setDragOverTabId(tab.id);
            }
          }}
          onDragLeave={() => {
            if (dragOverTabId === tab.id) setDragOverTabId(null);
          }}
          onDrop={(e) => handleDropOnTab(e, tab.id)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setContextMenuTabId(tab.id);
          }}
          onClick={() => {
            onSelectTab(tab.id);
            onCloseModal();
          }}
          className={`relative flex items-center justify-between gap-2.5 min-h-[56px] px-3 py-2 rounded-xl cursor-pointer transition-all ${
            isDropTarget
              ? 'ring-2 ring-cyan-500 scale-[1.01] shadow-lg'
              : isActive
              ? 'ring-2 ring-cyan-500 border border-cyan-500/60 bg-cyan-50/90 dark:bg-[#192842] [.omarvio-oled_&]:bg-neutral-900'
              : palette
              ? `border ${palette.border} bg-white dark:bg-[#161b28] [.omarvio-oled_&]:bg-neutral-950`
              : 'border border-slate-200 dark:border-white/10 [.omarvio-oled_&]:border-neutral-800 bg-white dark:bg-[#161b28] [.omarvio-oled_&]:bg-neutral-950 hover:border-slate-300 dark:hover:border-white/25'
          } ${isDragging ? 'opacity-45 scale-95' : ''}`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
              {tab.isIncognito ? (
                <Ghost className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
              ) : isHomeTab ? (
                <span className="text-xs font-black text-cyan-600 dark:text-cyan-400">O</span>
              ) : (
                <Globe className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-semibold truncate text-slate-900 dark:text-white leading-tight">
                {isHomeTab ? 'OMARVIO Browser' : tab.title || tx('Webpage', 'ওয়েবপেজ')}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5 tabular-nums">
                {hostLabel}
                {isActive ? ` · ${tx('Active', 'চালু')}` : ''}
                {tab.isSleeping ? ` · ${tx('Sleeping', 'স্লিপ')}` : ''}
                {tab.isIncognito ? ` · ${t('incognito')}` : ''}
                {tab.isSandboxed ? ` · ${tx('Sandbox', 'স্যান্ডবক্স')}` : ''}
                {tab.workspace ? ` · ${tab.workspace.toUpperCase()}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setContextMenuTabId(tab.id);
              }}
              aria-label={tx('Tab options', 'ট্যাব অপশন')}
              title={tx('Tab options', 'ট্যাব অপশন')}
              className="w-9 h-9 rounded-xl text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCloseTab(tab.id);
              }}
              aria-label={tx('Close Tab', 'ট্যাব বন্ধ করুন')}
              title={tx('Close Tab', 'ট্যাব বন্ধ করুন')}
              className="w-9 h-9 rounded-xl text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        key={tab.id}
        draggable
        onDragStart={(e) => {
          setDraggingTabId(tab.id);
          e.dataTransfer.effectAllowed = 'move';
          try {
            e.dataTransfer.setData('text/plain', tab.id);
          } catch {}
        }}
        onDragEnd={clearDragState}
        onDragOver={(e) => {
          if (draggingTabId && draggingTabId !== tab.id) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            setDragOverTabId(tab.id);
          }
        }}
        onDragLeave={() => {
          if (dragOverTabId === tab.id) setDragOverTabId(null);
        }}
        onDrop={(e) => handleDropOnTab(e, tab.id)}
        onTouchStart={(e) => {
          if (!isCardStack || e.touches.length !== 1) return;
          setSwipeState({
            tabId: tab.id,
            startX: e.touches[0].clientX,
            startY: e.touches[0].clientY,
            dx: 0,
            isHorizontal: null,
          });
        }}
        onTouchMove={(e) => {
          if (!swipeState || swipeState.tabId !== tab.id || e.touches.length !== 1) return;
          const dx = e.touches[0].clientX - swipeState.startX;
          const dy = e.touches[0].clientY - swipeState.startY;
          if (swipeState.isHorizontal === null) {
            if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.35) {
              setSwipeState({ ...swipeState, dx, isHorizontal: true });
            } else if (Math.abs(dy) > 12) {
              setSwipeState(null);
            }
          } else if (swipeState.isHorizontal) {
            setSwipeState({ ...swipeState, dx });
          }
        }}
        onTouchEnd={() => {
          if (!swipeState || swipeState.tabId !== tab.id) return;
          const shouldClose = swipeState.isHorizontal && Math.abs(swipeState.dx) > 96;
          setSwipeState(null);
          if (shouldClose) {
            onCloseTab(tab.id);
          }
        }}
        onTouchCancel={() => setSwipeState(null)}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setContextMenuTabId(tab.id);
        }}
        onClick={() => {
          if (Math.abs(activeSwipeDx) > 16) return;
          onSelectTab(tab.id);
          onCloseModal();
        }}
        style={
          isCardStack
            ? {
                zIndex: isActive ? totalInList + 2 : index + 1,
                transform:
                  activeSwipeDx !== 0
                    ? `translateX(${activeSwipeDx}px) rotate(${(activeSwipeDx / 32).toFixed(1)}deg)`
                    : undefined,
                opacity: isDragging ? 0.45 : swipeOpacity,
              }
            : undefined
        }
        className={`relative flex flex-col overflow-hidden cursor-pointer transition-all group ${
          isCardStack
            ? `w-full h-32 sm:h-36 rounded-2xl ${
                index > 0 ? '-mt-12 sm:-mt-14 hover:-mt-2 transition-[margin] duration-200' : ''
              } ${
                isActive ? 'mb-2 shadow-[0_-8px_22px_rgba(6,182,212,0.22)]' : 'shadow-[0_-6px_18px_rgba(0,0,0,0.22)] dark:shadow-[0_-8px_22px_rgba(0,0,0,0.58)]'
              }`
            : 'h-32 sm:h-36 rounded-2xl active:scale-[0.98] shadow-sm dark:shadow-md'
        } ${
          isDropTarget
            ? 'ring-2 ring-cyan-400 scale-[1.01] shadow-2xl shadow-cyan-500/30'
            : isActive
            ? 'ring-2 ring-cyan-500 border border-cyan-500/50'
            : palette
            ? `border ${palette.border}`
            : 'border border-slate-200 dark:border-white/12 [.omarvio-oled_&]:border-neutral-800 hover:border-slate-300 dark:hover:border-white/25'
        } ${isDragging && !isCardStack ? 'opacity-45 scale-95' : ''} ${
          tab.isIncognito
            ? 'bg-slate-100 dark:bg-[#14151a] [.omarvio-oled_&]:bg-neutral-950'
            : 'bg-white dark:bg-[#1c1e24] [.omarvio-oled_&]:bg-neutral-950'
        }`}
      >
        {/* Drop-to-Group Overlay Hint */}
        {isDropTarget && (
          <div className="absolute inset-0 z-20 bg-cyan-950/85 backdrop-blur-[1px] flex flex-col items-center justify-center p-3 text-center pointer-events-none">
            <FolderPlus className="w-7 h-7 text-cyan-300 mb-1.5" />
            <span className="text-xs font-bold text-cyan-100">
              {tab.groupId
                ? tx(`Move to "${tab.groupName}"`, `"${tab.groupName}" গ্রুপে নিন`)
                : tx('Drop to Group Tabs', 'ট্যাব গ্রুপ করতে ছেড়ে দিন')}
            </span>
          </div>
        )}

        {/* Card Header Bar */}
        <div
          className={`w-full flex items-center justify-between px-2.5 py-1.5 z-10 border-b border-slate-200 dark:border-white/8 ${
            isActive
              ? 'bg-cyan-50 dark:bg-[#1d2b44] text-slate-900 dark:text-white'
              : tab.isIncognito
              ? 'bg-slate-200/80 dark:bg-[#111216] text-slate-800 dark:text-slate-200'
              : 'bg-slate-100 dark:bg-[#252830] [.omarvio-oled_&]:bg-neutral-900 text-slate-900 dark:text-slate-100'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1 mr-1.5">
            <div className="w-6 h-6 rounded-lg bg-white dark:bg-black/30 border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
              {tab.isIncognito ? (
                <Ghost className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
              ) : isHomeTab ? (
                <span className="text-[11px] font-black text-cyan-600 dark:text-cyan-400">O</span>
              ) : (
                <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate text-slate-900 dark:text-white leading-tight">
                {isHomeTab ? 'OMARVIO Browser' : tab.title || tx('Webpage', 'ওয়েবপেজ')}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate leading-tight tabular-nums">
                {hostLabel}
                {isActive ? ` · ${tx('Active', 'চালু')}` : ''}
                {tab.isSleeping ? ` · ${tx('Sleeping', 'স্লিপ')}` : ''}
                {tab.isIncognito ? ` · ${t('incognito')}` : ''}
                {tab.workspace ? ` · ${tab.workspace.toUpperCase()}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setContextMenuTabId(tab.id);
              }}
              aria-label={tx('Tab options', 'ট্যাব অপশন')}
              title={tx('Tab options', 'ট্যাব অপশন')}
              className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCloseTab(tab.id);
              }}
              aria-label={tx('Close Tab', 'ট্যাব বন্ধ করুন')}
              title={tx('Close Tab', 'ট্যাব বন্ধ করুন')}
              className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/15 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Card Preview Surface */}
        <div
          className={`flex-1 w-full relative overflow-hidden flex flex-col justify-between p-2.5 ${
            tab.isIncognito
              ? 'bg-gradient-to-b from-slate-50 to-slate-100 dark:from-[#13141c] dark:to-[#0a0b10]'
              : 'bg-gradient-to-b from-white to-slate-50 dark:from-[#151821] dark:to-[#0e1118] [.omarvio-oled_&]:from-black [.omarvio-oled_&]:to-neutral-950'
          }`}
        >
          {isHomeTab ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-center pointer-events-none select-none">
              <div className="text-xs font-black tracking-tight text-cyan-600 dark:text-cyan-400 mb-1.5">
                OMARVIO
              </div>
              <div className="w-4/5 max-w-[200px] h-6 rounded-lg bg-slate-100 dark:bg-white/90 border border-slate-200 dark:border-transparent flex items-center px-2.5 justify-between">
                <span className="text-[10px] text-slate-600 font-medium truncate">
                  {tx('Search or enter URL', 'সার্চ বা ঠিকানা লিখুন')}
                </span>
                <Search className="w-3 h-3 text-slate-500 shrink-0" />
              </div>
            </div>
          ) : (
            <div className="w-full h-full flex flex-col justify-between pointer-events-none select-none">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-1/3 h-2 rounded bg-cyan-500/20" />
                  <div className="w-1/4 h-2 rounded bg-slate-200 dark:bg-white/10" />
                </div>
                <div className="w-4/5 h-1.5 rounded bg-slate-200/80 dark:bg-white/8" />
              </div>

              <div className="w-full rounded-lg bg-slate-100 dark:bg-black/35 border border-slate-200 dark:border-white/8 px-2.5 py-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Globe className="w-3 h-3 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <span className="text-[10px] text-slate-600 dark:text-slate-300 truncate font-mono">
                    {tab.url}
                  </span>
                </div>
                {tab.isSleeping && (
                  <Moon className="w-3 h-3 text-emerald-500 dark:text-emerald-400 shrink-0" />
                )}
              </div>
            </div>
          )}

          {isCardStack && index < totalInList - 1 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-slate-200/70 dark:from-black/55 to-transparent" />
          )}
        </div>
      </div>
    );
  };

  const renderTabCollection = (list: Tab[]) => {
    if (viewMode === 'list') {
      return (
        <div className="w-full max-w-2xl mx-auto flex flex-col gap-2 pb-4">
          {list.map((tab, idx) => renderTabCard(tab, idx, list.length))}
        </div>
      );
    }
    if (viewMode === 'cards') {
      return (
        <div className="w-full max-w-2xl mx-auto flex flex-col pt-1 pb-6">
          {list.map((tab, idx) => renderTabCard(tab, idx, list.length))}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {list.map((tab, idx) => renderTabCard(tab, idx, list.length))}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-50 dark:bg-[#0b0e17] [.omarvio-oled_&]:bg-black text-slate-900 dark:text-slate-100 flex flex-col select-none animate-fadeIn"
      onClick={() => {
        if (contextMenuTabId) setContextMenuTabId(null);
      }}
    >
      {/* TOP TOOLBAR */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-white/10 [.omarvio-oled_&]:border-neutral-800 bg-white dark:bg-[#121622] [.omarvio-oled_&]:bg-black">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCloseModal}
            aria-label={t('backToBrowser')}
            title={t('backToBrowser')}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onNewTab();
              onCloseModal();
            }}
            aria-label={t('newTab')}
            title={t('newTab')}
            className="h-10 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center gap-1 font-bold text-xs shadow-sm active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{t('newTab')}</span>
          </button>
        </div>

        {/* Center Segmented View Switcher: Compact List vs Grid vs Card Stack */}
        <div className="flex items-center gap-0.5 p-1 rounded-xl bg-slate-100 dark:bg-[#1a1f2e] [.omarvio-oled_&]:bg-neutral-900 border border-slate-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => handleSetViewMode('list')}
            aria-pressed={viewMode === 'list'}
            title={tx('Compact List View', 'কম্প্যাক্ট তালিকা')}
            className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-cyan-500 text-slate-950 shadow-sm font-bold'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5 shrink-0" />
            <span>{tx('Compact', 'তালিকা')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSetViewMode('grid')}
            aria-pressed={viewMode === 'grid'}
            title={tx('Grid View', 'গ্রিড ভিউ')}
            className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'grid'
                ? 'bg-cyan-500 text-slate-950 shadow-sm font-bold'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>{tx('Grid', 'গ্রিড')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSetViewMode('cards')}
            aria-pressed={viewMode === 'cards'}
            title={tx('Card Stack View', 'কার্ড ভিউ')}
            className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'cards'
                ? 'bg-cyan-500 text-slate-950 shadow-sm font-bold'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>{tx('Cards', 'কার্ড')}</span>
          </button>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowHeaderMenu(!showHeaderMenu);
            }}
            aria-label={tx('Tabs options', 'ট্যাব অপশন')}
            title={tx('Tabs options', 'ট্যাব অপশন')}
            className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-colors cursor-pointer"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {showHeaderMenu && (
            <div className="absolute top-full right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#1e2230] [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-white/12 shadow-2xl py-1.5 z-50 animate-fadeIn">
              <button
                type="button"
                onClick={() => {
                  onNewTab();
                  setShowHeaderMenu(false);
                  onCloseModal();
                }}
                className="w-full px-4 py-2.5 text-left text-xs text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/8 transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-slate-500 dark:text-slate-300" /> {t('newTab')}
              </button>
              {onNewIncognitoTab && (
                <button
                  type="button"
                  onClick={() => {
                    onNewIncognitoTab();
                    setShowHeaderMenu(false);
                    onCloseModal();
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/8 transition-colors flex items-center gap-2.5 cursor-pointer"
                >
                  <Ghost className="w-4 h-4 text-slate-500 dark:text-slate-300" /> {tx('New Incognito tab', 'নতুন ছদ্মবেশী ট্যাব')}
                </button>
              )}
              {onAddTabToNewGroup && activeTabId && (
                <button
                  type="button"
                  onClick={() => {
                    onAddTabToNewGroup(activeTabId);
                    setShowHeaderMenu(false);
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs text-cyan-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-white/8 transition-colors flex items-center gap-2.5 cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4 text-cyan-600 dark:text-cyan-400" /> {tx('Group active tab', 'সক্রিয় ট্যাব গ্রুপ করুন')}
                </button>
              )}
              {onCloseAllTabs && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseAllTabs();
                    setShowHeaderMenu(false);
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex items-center gap-2.5 border-t border-slate-200 dark:border-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4 text-rose-500 dark:text-rose-400" /> {tx('Close all tabs', 'সব ট্যাব বন্ধ করুন')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* SEARCH INPUT & SWIPE HINT */}
      <div className="px-3.5 pt-2.5 pb-1.5 space-y-1.5 max-w-3xl mx-auto w-full">
        <div className="w-full h-11 rounded-xl bg-white dark:bg-[#161a26] [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-white/12 flex items-center px-3.5 gap-2.5 shadow-sm">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tx('Search your tabs or groups', 'আপনার ট্যাব বা গ্রুপ খুঁজুন')}
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={tx('Clear search', 'খোঁজা মুছুন')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {/* Workspaces Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: tx('All Tabs', 'সব ট্যাব') },
              { id: 'work', label: tx('Work', 'কাজ') },
              { id: 'study', label: tx('Study', 'পড়াশোনা') },
              { id: 'media', label: tx('Media', 'মিডিয়া') },
              { id: 'burn', label: tx('Auto-Burn', 'অটো-বার্ন') },
            ] as const
          ).map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => setWorkspaceFilter(ws.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                workspaceFilter === ws.id
                  ? 'bg-cyan-500/15 dark:bg-cyan-500/20 border-cyan-500/60 dark:border-cyan-400/60 text-cyan-700 dark:text-cyan-200'
                  : 'bg-white dark:bg-[#161a26] [.omarvio-oled_&]:bg-neutral-950 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {ws.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 flex items-center justify-between gap-2">
          <span>
            {viewMode === 'cards'
              ? tx('Swipe a card sideways to close, or tap to switch', 'ট্যাব বন্ধ করতে কার্ড ডানে/বামে সোয়াইপ করুন বা ট্যাপ করে সুইচ করুন')
              : tx('Tap any tab to switch, drag onto another to group, or tap ⋮ for options', 'সুইচ করতে ট্যাপ করুন, গ্রুপ করতে ড্র্যাগ করুন বা ⋮ মেনু খুলুন')}
          </span>
          {draggingTabId && (
            <span className="text-cyan-600 dark:text-cyan-400 font-semibold shrink-0">
              {tx('Drop to group', 'গ্রুপ করতে ছাড়ুন')}
            </span>
          )}
        </p>
      </div>

      {/* TAB GROUPS & COLLECTION */}
      <div className="flex-1 overflow-y-auto px-3.5 py-2 space-y-4 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-neutral-700">
        {groups.map((group) => {
          const palette = getGroupPalette(group.groupColor);
          const isCollapsed = !!collapsedGroups[group.groupId];
          const isGroupDropActive = dragOverGroupId === group.groupId;

          return (
            <div
              key={group.groupId}
              onDragOver={(e) => {
                if (draggingTabId) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  setDragOverGroupId(group.groupId);
                }
              }}
              onDragLeave={() => {
                if (dragOverGroupId === group.groupId) setDragOverGroupId(null);
              }}
              onDrop={(e) => handleDropOnGroup(e, group)}
              className={`max-w-3xl mx-auto w-full rounded-2xl border overflow-hidden transition-all ${
                isGroupDropActive
                  ? `ring-2 ${palette.ring} border-transparent bg-slate-100 dark:bg-[#1a2232]`
                  : `${palette.border} bg-white dark:bg-[#141824] [.omarvio-oled_&]:bg-neutral-950`
              }`}
            >
              <div
                className={`flex items-center justify-between px-3 py-2 ${palette.headerBg} border-b border-slate-200 dark:border-white/5`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedGroups((prev) => ({
                        ...prev,
                        [group.groupId]: !prev[group.groupId],
                      }))
                    }
                    className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    title={isCollapsed ? tx('Expand group', 'গ্রুপ খুলুন') : tx('Collapse group', 'গ্রুপ ছোট করুন')}
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${palette.dot}`} />

                  {editingGroupId === group.groupId ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (editingGroupName.trim()) {
                          onRenameGroup?.(group.groupId, editingGroupName.trim());
                        }
                        setEditingGroupId(null);
                      }}
                      className="flex items-center gap-1 flex-1 min-w-0"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={editingGroupName}
                        onChange={(e) => setEditingGroupName(e.target.value)}
                        onBlur={() => {
                          if (editingGroupName.trim()) {
                            onRenameGroup?.(group.groupId, editingGroupName.trim());
                          }
                          setEditingGroupId(null);
                        }}
                        className="bg-white dark:bg-black/40 border border-slate-300 dark:border-white/20 rounded-md px-2 py-0.5 text-xs text-slate-900 dark:text-white focus:outline-none w-full max-w-[160px]"
                      />
                      <button
                        type="submit"
                        className="p-1 text-emerald-600 dark:text-emerald-300 hover:text-emerald-500 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroupId(group.groupId);
                        setEditingGroupName(group.groupName);
                      }}
                      className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer group/name"
                      title={tx('Rename group', 'গ্রুপের নাম বদলান')}
                    >
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {group.groupName}
                      </span>
                      <Edit3 className="w-3 h-3 text-slate-400 opacity-0 group-hover/name:opacity-100 transition-opacity shrink-0" />
                    </button>
                  )}

                  <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-300 tabular-nums shrink-0">
                    · {group.tabs.length}
                    {isCollapsed ? ` · ${tx('Collapsed', 'সংকুচিত')}` : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onNewTabInGroup && (
                    <button
                      type="button"
                      onClick={() => {
                        onNewTabInGroup(group.groupId, group.groupName, group.groupColor);
                        onCloseModal();
                      }}
                      title={tx('New tab in group', 'এই গ্রুপে নতুন ট্যাব')}
                      className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                  {onCloseGroup && (
                    <button
                      type="button"
                      onClick={() => onCloseGroup(group.groupId)}
                      title={tx('Close group', 'পুরো গ্রুপ বন্ধ করুন')}
                      className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {!isCollapsed && <div className="p-2.5">{renderTabCollection(group.tabs)}</div>}
            </div>
          );
        })}

        <div
          onDragOver={(e) => {
            if (draggingTabId) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setDragOverUngrouped(true);
            }
          }}
          onDragLeave={() => setDragOverUngrouped(false)}
          onDrop={handleDropOnUngrouped}
          className={`max-w-3xl mx-auto w-full rounded-2xl transition-all ${
            dragOverUngrouped ? 'ring-2 ring-slate-400/70 bg-slate-200/50 dark:bg-white/5 p-2' : ''
          }`}
        >
          {groups.length > 0 && ungroupedTabs.length > 0 && (
            <div className="flex items-center gap-1.5 px-1 pb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
              <Layers className="w-3.5 h-3.5" />
              <span>
                {tx('Open tabs', 'খোলা ট্যাব')} ({ungroupedTabs.length})
              </span>
            </div>
          )}

          {ungroupedTabs.length > 0 ? (
            renderTabCollection(ungroupedTabs)
          ) : (
            filteredTabs.length === 0 && (
              <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
                {tx('No matching tabs found.', 'কোনো মিল থাকা ট্যাব পাওয়া যায়নি।')}
              </div>
            )
          )}
        </div>
      </div>

      {/* Per-Tab Context Menu Sheet */}
      {contextTab && (
        <div
          className="fixed inset-0 z-50 bg-black/60 dark:bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3 animate-fadeIn"
          onClick={() => setContextMenuTabId(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1e222e] [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#161924] [.omarvio-oled_&]:bg-black">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {contextTab.url ? contextTab.title || tx('Webpage', 'ওয়েবপেজ') : 'OMARVIO Browser'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {contextTab.url || tx('Home Page', 'হোম পেজ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContextMenuTabId(null)}
                aria-label={t('close')}
                className="w-9 h-9 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-1.5">
              <button
                type="button"
                onClick={() => {
                  onAddTabToNewGroup?.(contextTab.id);
                  setContextMenuTabId(null);
                }}
                className="w-full px-4 py-3 text-left text-sm text-cyan-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-white/8 flex items-center gap-3 cursor-pointer font-medium"
              >
                <FolderPlus className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span>{tx('Add to New Group', 'নতুন গ্রুপে যোগ করুন')}</span>
              </button>

              {allGroupsForMenu
                .filter((g) => g.groupId !== contextTab.groupId)
                .map((g) => {
                  const p = getGroupPalette(g.groupColor);
                  return (
                    <button
                      key={g.groupId}
                      type="button"
                      onClick={() => {
                        onAssignTabToGroup?.(contextTab.id, g.groupId, g.groupName, g.groupColor);
                        setContextMenuTabId(null);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 flex items-center gap-3 cursor-pointer"
                    >
                      <span className={`w-3 h-3 rounded-sm shrink-0 ml-0.5 ${p.dot}`} />
                      <span className="truncate">
                        {tx(`Move to "${g.groupName}"`, `"${g.groupName}" গ্রুপে নিন`)}
                      </span>
                    </button>
                  );
                })}

              {contextTab.groupId && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveTabFromGroup?.(contextTab.id);
                    setContextMenuTabId(null);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-amber-700 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-white/8 flex items-center gap-3 cursor-pointer"
                >
                  <FolderMinus className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                  <span>
                    {tx(`Remove from "${contextTab.groupName}"`, `"${contextTab.groupName}" থেকে সরান`)}
                  </span>
                </button>
              )}

              {onSleepTab && contextTab.url && !contextTab.isSleeping && (
                <button
                  type="button"
                  onClick={() => {
                    onSleepTab(contextTab.id);
                    setContextMenuTabId(null);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-emerald-700 dark:text-emerald-300 hover:bg-slate-100 dark:hover:bg-white/8 flex items-center gap-3 cursor-pointer border-t border-slate-200 dark:border-white/8"
                >
                  <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{tx('Sleep Tab (Save RAM)', 'ট্যাব স্লিপ করুন (RAM সাশ্রয়)')}</span>
                </button>
              )}

              {onDuplicateTab && (
                <button
                  type="button"
                  onClick={() => {
                    onDuplicateTab(contextTab.id);
                    setContextMenuTabId(null);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 flex items-center gap-3 cursor-pointer border-t border-slate-200 dark:border-white/8"
                >
                  <Copy className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>{tx('Duplicate Tab', 'ট্যাব ডুপ্লিকেট করুন')}</span>
                </button>
              )}

              {onSetTabWorkspace && (
                <div className="px-4 py-2.5 border-t border-slate-200 dark:border-white/8 space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>{tx('Workspace Tag', 'ওয়ার্কস্পেস ট্যাগ')}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(['work', 'study', 'media', 'burn'] as const).map((ws) => (
                      <button
                        key={ws}
                        type="button"
                        onClick={() => {
                          onSetTabWorkspace(contextTab.id, contextTab.workspace === ws ? undefined : ws);
                          setContextMenuTabId(null);
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          contextTab.workspace === ws
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {ws === 'burn' ? tx('Auto-Burn', 'অটো-বার্ন') : ws.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {onSetTabExpiry && (
                <div className="px-4 py-2.5 border-t border-slate-200 dark:border-white/8 space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    <span>{tx('Time-Capsule Auto-Close', 'অটো-ক্লোজ টাইম ক্যাপসুল')}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '24h', ms: 24 * 3600_000 },
                      { label: '7d', ms: 7 * 24 * 3600_000 },
                      { label: '30d', ms: 30 * 24 * 3600_000 },
                      { label: tx('Off', 'বন্ধ'), ms: 0 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          onSetTabExpiry(
                            contextTab.id,
                            opt.ms > 0 ? Date.now() + opt.ms : undefined
                          );
                          setContextMenuTabId(null);
                        }}
                        className="px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-50 dark:bg-slate-900 hover:bg-amber-100 dark:hover:bg-slate-800 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-500/30 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onCloseTab(contextTab.id);
                  setContextMenuTabId(null);
                }}
                className="w-full px-4 py-2.5 text-left text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-3 cursor-pointer border-t border-slate-200 dark:border-white/8"
              >
                <X className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                <span>{tx('Close Tab', 'ট্যাব বন্ধ করুন')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Done / Return bar */}
      <div className="w-full px-3.5 py-2.5 bg-white dark:bg-[#121622] [.omarvio-oled_&]:bg-black border-t border-slate-200 dark:border-white/10 [.omarvio-oled_&]:border-neutral-800 flex items-center justify-between">
        <span className="text-xs text-slate-500 dark:text-slate-400 pl-1 tabular-nums">
          {tabs.length} {tx(tabs.length === 1 ? 'tab open' : 'tabs open', 'টি ট্যাব খোলা')}
          {groups.length > 0
            ? ` · ${groups.length} ${tx(groups.length === 1 ? 'group' : 'groups', 'টি গ্রুপ')}`
            : ''}
        </span>
        <button
          type="button"
          onClick={onCloseModal}
          className="min-h-[42px] px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-colors shadow-sm cursor-pointer"
        >
          {t('done')}
        </button>
      </div>
    </div>
  );
};
