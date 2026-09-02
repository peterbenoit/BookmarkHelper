import "@picocss/pico/css/pico.min.css";
import "./styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { analyzeLibrary, apiKeyPreview, bookmarksToArchive, libraryFromTree, parseClaudeDecisions, type Bookmark, type BookmarkLibrary, type LibraryHealth } from "./lib/bookmarks";

declare const chrome: { bookmarks: { getTree: () => Promise<unknown[]>; create: (details: { parentId: string; title: string }) => Promise<{ id: string }>; move: (id: string, destination: { parentId: string }) => Promise<unknown> }; storage: { local: { get: (key: string | string[]) => Promise<Record<string, string>>; set: (value: Record<string, string>) => Promise<void> } } };
type State = { library: BookmarkLibrary; health: LibraryHealth };

function App() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [savedKey, setSavedKey] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [organizing, setOrganizing] = useState(false);
  const [organizeMessage, setOrganizeMessage] = useState("");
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
  const organizeDuplicates = async () => {
    if (!state || !savedKey || state.health.duplicateGroups.length === 0) return;
    setOrganizing(true); setOrganizeMessage("");
    try {
      const duplicateGroups = state.health.duplicateGroups.map((group) => group.map(({ id, title, url, folderPath }) => ({ id, title, url, folderPath })));
      const response = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": savedKey, "anthropic-version": "2023-06-01", ...(workspaceId.trim() ? { "anthropic-workspace-id": workspaceId.trim() } : {}) }, body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1600, system: "You organize a private bookmark library. For each exact duplicate group, choose exactly one bookmark ID to keep. Prefer the clearest title and most meaningful folder context. Return only valid JSON: {\"decisions\":[{\"url\":string,\"keepId\":string}]}. Do not recommend anything else.", messages: [{ role: "user", content: JSON.stringify({ duplicateGroups }) }] }) });
      if (!response.ok) {
        const failure = await response.json().catch(() => null) as { error?: { message?: string } } | null;
        throw new Error(failure?.error?.message ?? `Anthropic returned HTTP ${response.status}. Reload the extension if you just updated it.`);
      }
      const message = await response.json() as { content?: Array<{ text?: string }> };
      const decisions = parseClaudeDecisions(message.content?.map((part) => part.text ?? "").join("") ?? "{}");
      let applied = 0;
      for (const group of state.health.duplicateGroups) {
        const keepId = decisions.find((decision) => decision.url === group[0].url)?.keepId;
        if (keepId && group.some((bookmark) => bookmark.id === keepId)) { await archiveDuplicates(group, keepId); applied += 1; }
      }
      setOrganizeMessage(`Claude organized ${applied} duplicate ${applied === 1 ? "group" : "groups"}. Archived copies remain recoverable.`);
    } catch (reason) { setOrganizeMessage(reason instanceof TypeError && reason.message === "Failed to fetch" ? "The request was blocked. Reload the extension from chrome://extensions so it receives the Anthropic permission, then try again." : reason instanceof Error ? reason.message : "Claude could not organize these duplicates."); }
    finally { setOrganizing(false); }
  };
  useEffect(() => { load(); chrome.storage.local.get(["anthropicSettings", "anthropicApiKey"]).then((value) => { const settings = JSON.parse(value.anthropicSettings ?? "{}"); setSavedKey(settings.apiKey ?? value.anthropicApiKey ?? ""); setWorkspaceId(settings.workspaceId ?? ""); }); }, []);
  const saveKey = async () => { const key = apiKey.trim() || savedKey; if (!key) return; await chrome.storage.local.set({ anthropicSettings: JSON.stringify({ apiKey: key, workspaceId: workspaceId.trim() }) }); setSavedKey(key); setApiKey(""); };
  return <main className="app-shell"><header><div><p className="eyebrow">A calmer web library</p><h1>Bookmark Helper</h1></div><button className="secondary outline" onClick={load}>Refresh</button></header>
    {error ? <section className="empty"><h2>Connect your library.</h2><p>{error}</p></section> : !state ? <section className="empty"><p aria-busy="true">Reading your bookmark library…</p></section> : <Library state={state} apiKey={apiKey} savedKey={savedKey} workspaceId={workspaceId} onWorkspaceChange={setWorkspaceId} onKeyChange={setApiKey} onSaveKey={saveKey} onOrganize={organizeDuplicates} organizing={organizing} organizeMessage={organizeMessage} />}</main>;
}

function findNodes(nodes: Array<{ id: string; title: string; children?: unknown[] }>): Array<{ id: string; title: string; children?: unknown[] }> { return nodes.flatMap((node) => [node, ...findNodes(node.children as Array<{ id: string; title: string; children?: unknown[] }> ?? [])]); }

function Library({ state, apiKey, savedKey, workspaceId, onWorkspaceChange, onKeyChange, onSaveKey, onOrganize, organizing, organizeMessage }: { state: State; apiKey: string; savedKey: string; workspaceId: string; onWorkspaceChange: (value: string) => void; onKeyChange: (value: string) => void; onSaveKey: () => Promise<void>; onOrganize: () => Promise<void>; organizing: boolean; organizeMessage: string }) {
  const { library, health } = state;
  return <><section className="intro"><p className="eyebrow">Live browser library</p><h2>Make sense of what you’ve already saved.</h2><p>Bookmark Helper reads the live bookmark tree. It never changes a link unless you approve a specific suggestion.</p></section>
    <nav aria-label="Library views"><button className="active">Overview</button><button>Review queue <span>{health.duplicateGroups.length + health.vagueFolders.length}</span></button><button>AI organizer <small>soon</small></button></nav>
    <section className="metrics"><article><strong>{library.bookmarks.length}</strong><span>saved links</span></article><article><strong>{library.folders.length}</strong><span>folders</span></article><article><strong>{health.duplicateGroups.length}</strong><span>duplicate groups</span></article></section>
    <section className="review"><div><p className="eyebrow">Let Claude handle it</p><h3>A library that tidies itself</h3></div><Suggestion title="Duplicate destinations" count={health.duplicateGroups.length} body={health.duplicateGroups.length ? "Claude compares the titles and folder context, keeps the strongest version, and moves redundant copies into a recoverable archive." : "No duplicate destinations found."} />
      <button onClick={onOrganize} disabled={!savedKey || organizing || !health.duplicateGroups.length}>{organizing ? "Claude is organizing…" : `Let Claude fix ${health.duplicateGroups.length} duplicate groups`}</button>{organizeMessage && <small>{organizeMessage}</small>}
      <Suggestion title="Folders that need a name" count={health.vagueFolders.length} body={health.vagueFolders.length ? `“${health.vagueFolders.slice(0, 3).map((folder) => folder.name).join("”, “")}” give the organizer too little context. Claude can suggest names from their contents.` : "No obviously vague folder names found."} />
      <Suggestion title="Deep folder paths" count={health.deepFolders.length} body={health.deepFolders.length ? "Some bookmarks live two or more levels down. The organizer can suggest a calmer structure without breaking your existing library." : "No overly nested paths found."} /></section>
    <section className="ai-note"><p className="eyebrow">The useful part, next</p><h3>AI that proposes a better library—not an AI search box.</h3><p>Claude will study selected folders and propose renames, merges, collections, and safe moves. Each plan will explain its reasoning and require your approval.</p><details><summary>{savedKey ? `Claude key connected (${apiKeyPreview(savedKey)})` : "Connect your Claude key"}</summary><label>Anthropic API key<input value={apiKey} type="password" autoComplete="off" onChange={(event) => onKeyChange(event.target.value)} placeholder="sk-ant-…" /></label><label>Anthropic workspace ID<input value={workspaceId} autoComplete="off" onChange={(event) => onWorkspaceChange(event.target.value)} placeholder="ws_…" /></label><small>Required only for identity-linked keys. Both values stay in this browser’s extension storage.</small><button onClick={onSaveKey} disabled={!apiKey.trim() && !savedKey}>Save Claude settings</button></details></section></>;
}
function Suggestion({ title, count, body }: { title: string; count: number; body: string }) { return <article><div><h3>{title}</h3><p>{body}</p></div><strong>{count}</strong></article>; }
createRoot(document.getElementById("root")!).render(<App />);
