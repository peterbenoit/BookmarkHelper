import "@picocss/pico/css/pico.min.css";
import "./styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { analyzeLibrary, apiKeyPreview, bookmarksToArchive, libraryFromTree, type Bookmark, type BookmarkLibrary, type LibraryHealth } from "./lib/bookmarks";

declare const chrome: { bookmarks: { getTree: () => Promise<unknown[]>; create: (details: { parentId: string; title: string }) => Promise<{ id: string }>; move: (id: string, destination: { parentId: string }) => Promise<unknown> }; storage: { local: { get: (key: string) => Promise<Record<string, string>>; set: (value: Record<string, string>) => Promise<void> } } };
type State = { library: BookmarkLibrary; health: LibraryHealth };

function App() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [savedKey, setSavedKey] = useState("");
  const load = async () => {
    try { const library = libraryFromTree(await chrome.bookmarks.getTree() as never); setState({ library, health: analyzeLibrary(library) }); setError(null); }
    catch { setError("Bookmark Helper needs permission to read your bookmarks. Reload the unpacked extension and allow the Bookmarks permission."); }
  };
  const archiveDuplicates = async (group: Bookmark[], keepId: string) => {
    const tree = await chrome.bookmarks.getTree() as Array<{ id: string; title: string; children?: unknown[] }>;
    const findArchive = (nodes: Array<{ id: string; title: string; children?: unknown[] }>): string | undefined => nodes.flatMap((node) => [node, ...findNodes(node.children as Array<{ id: string; title: string; children?: unknown[] }> ?? [])]).find((node) => node.title === "Bookmark Helper Archive")?.id;
    const archiveId = findArchive(tree) ?? (await chrome.bookmarks.create({ parentId: "2", title: "Bookmark Helper Archive" })).id;
    await Promise.all(bookmarksToArchive(group, keepId).map((bookmark) => chrome.bookmarks.move(bookmark.id, { parentId: archiveId })));
    await load();
  };
  useEffect(() => { load(); chrome.storage.local.get("anthropicApiKey").then((value) => setSavedKey(value.anthropicApiKey ?? "")); }, []);
  const saveKey = async () => { if (!apiKey.trim()) return; await chrome.storage.local.set({ anthropicApiKey: apiKey.trim() }); setSavedKey(apiKey.trim()); setApiKey(""); };
  return <main className="app-shell"><header><div><p className="eyebrow">A calmer web library</p><h1>Bookmark Helper</h1></div><button className="secondary outline" onClick={load}>Refresh</button></header>
    {error ? <section className="empty"><h2>Connect your library.</h2><p>{error}</p></section> : !state ? <section className="empty"><p aria-busy="true">Reading your bookmark library…</p></section> : <Library state={state} onArchive={archiveDuplicates} apiKey={apiKey} savedKey={savedKey} onKeyChange={setApiKey} onSaveKey={saveKey} />}</main>;
}

function findNodes(nodes: Array<{ id: string; title: string; children?: unknown[] }>): Array<{ id: string; title: string; children?: unknown[] }> { return nodes.flatMap((node) => [node, ...findNodes(node.children as Array<{ id: string; title: string; children?: unknown[] }> ?? [])]); }

function Library({ state, onArchive, apiKey, savedKey, onKeyChange, onSaveKey }: { state: State; onArchive: (group: Bookmark[], keepId: string) => Promise<void>; apiKey: string; savedKey: string; onKeyChange: (value: string) => void; onSaveKey: () => Promise<void> }) {
  const { library, health } = state;
  return <><section className="intro"><p className="eyebrow">Live browser library</p><h2>Make sense of what you’ve already saved.</h2><p>Bookmark Helper reads the live bookmark tree. It never changes a link unless you approve a specific suggestion.</p></section>
    <nav aria-label="Library views"><button className="active">Overview</button><button>Review queue <span>{health.duplicateGroups.length + health.vagueFolders.length}</span></button><button>AI organizer <small>soon</small></button></nav>
    <section className="metrics"><article><strong>{library.bookmarks.length}</strong><span>saved links</span></article><article><strong>{library.folders.length}</strong><span>folders</span></article><article><strong>{health.duplicateGroups.length}</strong><span>duplicate groups</span></article></section>
    <section className="review"><div><p className="eyebrow">Start here</p><h3>A small, explainable queue</h3></div><Suggestion title="Duplicate destinations" count={health.duplicateGroups.length} body={health.duplicateGroups.length ? "Select the version to keep. The other copies move into Bookmark Helper Archive; no bookmark is deleted." : "No duplicate destinations found."} />
      {health.duplicateGroups.slice(0, 3).map((group) => <details className="duplicate" key={group[0].id}><summary>{group[0].url}</summary>{group.map((bookmark) => <button className="secondary outline" key={bookmark.id} onClick={() => onArchive(group, bookmark.id)}>Keep “{bookmark.title}”</button>)}</details>)}
      <Suggestion title="Folders that need a name" count={health.vagueFolders.length} body={health.vagueFolders.length ? `“${health.vagueFolders.slice(0, 3).map((folder) => folder.name).join("”, “")}” give the organizer too little context. Claude can suggest names from their contents.` : "No obviously vague folder names found."} />
      <Suggestion title="Deep folder paths" count={health.deepFolders.length} body={health.deepFolders.length ? "Some bookmarks live two or more levels down. The organizer can suggest a calmer structure without breaking your existing library." : "No overly nested paths found."} /></section>
    <section className="ai-note"><p className="eyebrow">The useful part, next</p><h3>AI that proposes a better library—not an AI search box.</h3><p>Claude will study selected folders and propose renames, merges, collections, and safe moves. Each plan will explain its reasoning and require your approval.</p><details><summary>{savedKey ? `Claude key connected (${apiKeyPreview(savedKey)})` : "Connect your Claude key"}</summary><label>Anthropic API key<input value={apiKey} type="password" autoComplete="off" onChange={(event) => onKeyChange(event.target.value)} placeholder="sk-ant-…" /></label><small>Stored only in this browser’s extension storage. Nothing is sent until you ask Claude to organize a folder.</small><button onClick={onSaveKey} disabled={!apiKey.trim()}>Save key locally</button></details></section></>;
}
function Suggestion({ title, count, body }: { title: string; count: number; body: string }) { return <article><div><h3>{title}</h3><p>{body}</p></div><strong>{count}</strong></article>; }
createRoot(document.getElementById("root")!).render(<App />);
