import "@picocss/pico/css/pico.min.css";
import "./styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { analyzeLibrary, libraryFromTree, type BookmarkLibrary, type LibraryHealth } from "./lib/bookmarks";

declare const chrome: { bookmarks: { getTree: () => Promise<unknown[]> } };
type State = { library: BookmarkLibrary; health: LibraryHealth };

function App() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try { const library = libraryFromTree(await chrome.bookmarks.getTree() as never); setState({ library, health: analyzeLibrary(library) }); setError(null); }
    catch { setError("Bookmark Helper needs permission to read your bookmarks. Reload the unpacked extension and allow the Bookmarks permission."); }
  };
  useEffect(() => { load(); }, []);
  return <main className="app-shell"><header><div><p className="eyebrow">A calmer web library</p><h1>Bookmark Helper</h1></div><button className="secondary outline" onClick={load}>Refresh</button></header>
    {error ? <section className="empty"><h2>Connect your library.</h2><p>{error}</p></section> : !state ? <section className="empty"><p aria-busy="true">Reading your bookmark library…</p></section> : <Library state={state} />}</main>;
}

function Library({ state }: { state: State }) {
  const { library, health } = state;
  return <><section className="intro"><p className="eyebrow">Live browser library</p><h2>Make sense of what you’ve already saved.</h2><p>Bookmark Helper reads the live bookmark tree. It never changes a link unless you approve a specific suggestion.</p></section>
    <nav aria-label="Library views"><button className="active">Overview</button><button>Review queue <span>{health.duplicateGroups.length + health.vagueFolders.length}</span></button><button>AI organizer <small>soon</small></button></nav>
    <section className="metrics"><article><strong>{library.bookmarks.length}</strong><span>saved links</span></article><article><strong>{library.folders.length}</strong><span>folders</span></article><article><strong>{health.duplicateGroups.length}</strong><span>duplicate groups</span></article></section>
    <section className="review"><div><p className="eyebrow">Start here</p><h3>A small, explainable queue</h3></div><Suggestion title="Duplicate destinations" count={health.duplicateGroups.length} body={health.duplicateGroups.length ? "Several saved links lead to the same place. You’ll be able to keep the best-labeled version and move the rest to Archive." : "No duplicate destinations found."} />
      <Suggestion title="Folders that need a name" count={health.vagueFolders.length} body={health.vagueFolders.length ? `“${health.vagueFolders.slice(0, 3).map((folder) => folder.name).join("”, “")}” give the organizer too little context. Claude can suggest names from their contents.` : "No obviously vague folder names found."} />
      <Suggestion title="Deep folder paths" count={health.deepFolders.length} body={health.deepFolders.length ? "Some bookmarks live two or more levels down. The organizer can suggest a calmer structure without breaking your existing library." : "No overly nested paths found."} /></section>
    <section className="ai-note"><p className="eyebrow">The useful part, next</p><h3>AI that proposes a better library—not an AI search box.</h3><p>Claude will study selected folders and propose renames, merges, collections, missing reference links, and safe moves. Each plan will say what it examined, why it recommends a change, and require your approval.</p><button disabled>Set up Claude</button></section></>;
}
function Suggestion({ title, count, body }: { title: string; count: number; body: string }) { return <article><div><h3>{title}</h3><p>{body}</p></div><strong>{count}</strong></article>; }
createRoot(document.getElementById("root")!).render(<App />);
