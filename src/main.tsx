import "@picocss/pico/css/pico.min.css";
import "./styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { analyzeLibrary, apiKeyPreview, bookmarksToArchive, libraryFromTree, parseClaudeDecisions, type Bookmark, type BookmarkLibrary, type ChromeBookmarkNode, type LibraryHealth } from "./lib/bookmarks";

declare const chrome: { bookmarks: { getTree: () => Promise<ChromeBookmarkNode[]>; create: (details: { parentId: string; title: string }) => Promise<{ id: string }>; move: (id: string, destination: { parentId: string }) => Promise<unknown>; update: (id: string, changes: { title: string }) => Promise<unknown> }; storage: { local: { get: (key: string | string[]) => Promise<Record<string, string>>; set: (value: Record<string, string>) => Promise<void> } } };
type State = { tree: ChromeBookmarkNode[]; library: BookmarkLibrary; health: LibraryHealth };

function App() {
  const [state, setState] = useState<State | null>(null); const [error, setError] = useState("");
  const [apiKey, setApiKey] = useState(""); const [savedKey, setSavedKey] = useState(""); const [workspaceId, setWorkspaceId] = useState("");
  const [organizing, setOrganizing] = useState(false); const [notice, setNotice] = useState(""); const [settingsOpen, setSettingsOpen] = useState(false);
  const load = async () => { try { const tree = await chrome.bookmarks.getTree(); const library = libraryFromTree(tree); setState({ tree, library, health: analyzeLibrary(library) }); setError(""); } catch { setError("Bookmark access is unavailable. Reload the extension and allow its Bookmarks permission."); } };
  useEffect(() => { load(); chrome.storage.local.get(["anthropicSettings", "anthropicApiKey"]).then((value) => { const settings = JSON.parse(value.anthropicSettings ?? "{}"); setSavedKey(settings.apiKey ?? value.anthropicApiKey ?? ""); setWorkspaceId(settings.workspaceId ?? ""); }); }, []);
  const rename = async (id: string, title: string) => { await chrome.bookmarks.update(id, { title }); await load(); };
  const move = async (id: string, parentId: string) => { await chrome.bookmarks.move(id, { parentId }); await load(); };
  const archiveDuplicates = async (group: Bookmark[], keepId: string) => { const tree = await chrome.bookmarks.getTree(); const archiveId = findNodes(tree).find((node) => node.title === "Bookmark Helper Archive")?.id ?? (await chrome.bookmarks.create({ parentId: "2", title: "Bookmark Helper Archive" })).id; await Promise.all(bookmarksToArchive(group, keepId).map((bookmark) => chrome.bookmarks.move(bookmark.id, { parentId: archiveId }))); };
  const organize = async () => {
    if (!state || !savedKey) { setNotice("Add a Claude key in the menu first."); return; }
    if (!state.health.duplicateGroups.length) { setNotice("No duplicate destinations to resolve."); return; }
    setOrganizing(true); setNotice("Claude is comparing duplicate bookmarks…");
    try {
      const duplicateGroups = state.health.duplicateGroups.map((group) => group.map(({ id, title, url, folderPath }) => ({ id, title, url, folderPath })));
      const response = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": savedKey, "anthropic-version": "2023-06-01", ...(workspaceId ? { "anthropic-workspace-id": workspaceId } : {}) }, body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1600, system: "Choose one canonical bookmark in each exact-duplicate group. Prefer specific titles and meaningful folder context. Return JSON only: {\"decisions\":[{\"url\":string,\"keepId\":string}]}", messages: [{ role: "user", content: JSON.stringify({ duplicateGroups }) }] }) });
      if (!response.ok) { const body = await response.json().catch(() => null) as { error?: { message?: string } } | null; throw new Error(body?.error?.message ?? `Anthropic returned HTTP ${response.status}`); }
      const responseBody = await response.json() as { content?: Array<{ text?: string }> }; const decisions = parseClaudeDecisions(responseBody.content?.map((part) => part.text ?? "").join("") ?? "{}");
      let count = 0; for (const group of state.health.duplicateGroups) { const keepId = decisions.find((item) => item.url === group[0].url)?.keepId; if (keepId && group.some((bookmark) => bookmark.id === keepId)) { await archiveDuplicates(group, keepId); count++; } }
      await load(); setNotice(`Claude resolved ${count} duplicate ${count === 1 ? "group" : "groups"}. Archived copies remain in Bookmark Helper Archive.`);
    } catch (reason) { setNotice(reason instanceof TypeError && reason.message === "Failed to fetch" ? "Request blocked—reload the extension so it receives the Anthropic permission." : reason instanceof Error ? reason.message : "Claude could not organize this library."); } finally { setOrganizing(false); }
  };
  const saveSettings = async () => { const key = apiKey.trim() || savedKey; if (!key) return; await chrome.storage.local.set({ anthropicSettings: JSON.stringify({ apiKey: key, workspaceId: workspaceId.trim() }) }); setSavedKey(key); setApiKey(""); setNotice("Claude settings saved locally."); };
  if (error) return <main className="workspace"><p className="error">{error}</p></main>; if (!state) return <main className="workspace"><p aria-busy="true">Loading bookmarks…</p></main>;
  return <main className="workspace"><header className="topbar"><div className="app-name">Library</div><div className="commands"><button className="quiet icon-button" onClick={load} title="Refresh bookmarks" aria-label="Refresh bookmarks">↻</button><button className="organize" onClick={organize} disabled={organizing}>{organizing ? "Organizing…" : "✦ Organize"}</button><button className="quiet icon-button" onClick={() => setSettingsOpen((open) => !open)} aria-label="Settings">⚙</button>{settingsOpen && <section className="settings-popover"><label>Anthropic API key<input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={savedKey ? `Saved ${apiKeyPreview(savedKey)}` : "sk-ant-…"} /></label><label>Workspace ID<input value={workspaceId} onChange={(event) => setWorkspaceId(event.target.value)} placeholder="ws_…" /></label><button onClick={saveSettings}>Save settings</button></section>}</div></header>
    {notice && <p className="notice">{notice}</p>}<section className="tree-header"><span>BOOKMARKS</span><span>{state.library.bookmarks.length} links · {state.library.folders.length} folders</span></section><BookmarkTree nodes={state.tree} onRename={rename} onMove={move} /></main>;
}

function BookmarkTree({ nodes, onRename, onMove }: { nodes: ChromeBookmarkNode[]; onRename: (id: string, title: string) => Promise<void>; onMove: (id: string, parentId: string) => Promise<void> }) { return <div className="tree">{nodes.map((node) => <TreeNode key={node.id} node={node} onRename={onRename} onMove={onMove} />)}</div>; }
function TreeNode({ node, onRename, onMove }: { node: ChromeBookmarkNode; onRename: (id: string, title: string) => Promise<void>; onMove: (id: string, parentId: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false); const [title, setTitle] = useState(node.title); const [dragged, setDragged] = useState(false); const folder = Boolean(node.children);
  const commit = async () => { if (title.trim() && title !== node.title) await onRename(node.id, title.trim()); setEditing(false); };
  if (folder) return <details className="folder" open draggable={node.id !== "0"} onDragStart={(event) => event.dataTransfer.setData("bookmark-id", node.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const id = event.dataTransfer.getData("bookmark-id"); if (id && id !== node.id) onMove(id, node.id); }}><summary>{editing ? <input autoFocus value={title} onClick={(event) => event.stopPropagation()} onChange={(event) => setTitle(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && commit()} /> : <span onDoubleClick={() => setEditing(true)}>{node.title || "Bookmarks"}</span>}</summary><div className="branch">{node.children?.map((child) => <TreeNode key={child.id} node={child} onRename={onRename} onMove={onMove} />)}</div></details>;
  return <div className={`bookmark ${dragged ? "dragging" : ""}`} draggable onDragStart={(event) => { event.dataTransfer.setData("bookmark-id", node.id); setDragged(true); }} onDragEnd={() => setDragged(false)}>{editing ? <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && commit()} /> : <span className="bookmark-meta" onDoubleClick={() => setEditing(true)}><span className="bookmark-title">{node.title || node.url}</span><span className="domain">{node.url ? new URL(node.url).hostname.replace("www.", "") : ""}</span></span>}</div>;
}
function findNodes(nodes: ChromeBookmarkNode[]): ChromeBookmarkNode[] { return nodes.flatMap((node) => [node, ...findNodes(node.children ?? [])]); }
createRoot(document.getElementById("root")!).render(<App />);
