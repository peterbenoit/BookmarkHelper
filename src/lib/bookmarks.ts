export type ChromeBookmarkNode = { id: string; title: string; url?: string; children?: ChromeBookmarkNode[] };
export type Folder = { id: string; name: string; path: string[] };
export type Bookmark = { id: string; title: string; url: string; folderId: string; folderPath: string[] };
export type BookmarkLibrary = { folders: Folder[]; bookmarks: Bookmark[] };
export type LibraryHealth = { duplicateGroups: Bookmark[][]; vagueFolders: Folder[]; deepFolders: Folder[] };

export function libraryFromTree(tree: ChromeBookmarkNode[]): BookmarkLibrary {
  const folders: Folder[] = [];
  const bookmarks: Bookmark[] = [];
  const visit = (node: ChromeBookmarkNode, parent?: Folder) => {
    if (node.url && parent) bookmarks.push({ id: node.id, title: node.title || node.url, url: node.url, folderId: parent.id, folderPath: parent.path });
    if (!node.children) return;
    const folder = node.id === "0" ? undefined : { id: node.id, name: node.title || "Untitled folder", path: [...(parent?.path ?? []), node.title || "Untitled folder"] };
    if (folder) folders.push(folder);
    node.children.forEach((child) => visit(child, folder ?? parent));
  };
  tree.forEach((node) => visit(node));
  return { folders, bookmarks };
}

const canonicalUrl = (value: string) => { try { const url = new URL(value); url.hash = ""; url.hostname = url.hostname.toLowerCase(); if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/$/, ""); return url.toString(); } catch { return value.trim().replace(/\/$/, ""); } };
const vagueNames = new Set(["stuff", "misc", "miscellaneous", "other", "links", "new folder", "untitled", "to sort"]);

export function analyzeLibrary(library: BookmarkLibrary): LibraryHealth {
  const urls = new Map<string, Bookmark[]>();
  library.bookmarks.forEach((bookmark) => urls.set(canonicalUrl(bookmark.url), [...(urls.get(canonicalUrl(bookmark.url)) ?? []), bookmark]));
  return { duplicateGroups: [...urls.values()].filter((group) => group.length > 1), vagueFolders: library.folders.filter((folder) => vagueNames.has(folder.name.trim().toLowerCase())), deepFolders: library.folders.filter((folder) => folder.path.length >= 2) };
}

export const bookmarksToArchive = (group: Bookmark[], keepId: string) => group.filter((bookmark) => bookmark.id !== keepId);
export const apiKeyPreview = (key: string) => `••••${key.slice(-4)}`;
