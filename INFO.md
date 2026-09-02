Here’s a build brief we can hand directly to a new Codex project.

# Bookmark Helper — Product Brief

## The problem

Bookmarks are easy to save and hard to use again.

People start with folders and good intentions, but over time their collection becomes a mix of valuable references, forgotten project material, outdated links, duplicates, and things whose titles no longer explain why they mattered. Conventional bookmark managers focus on filing; the more important problem is recall.

This project is a private, local-first bookmark companion that helps a person:

- Clean up an existing bookmark collection.
- Keep new bookmarks organized with very little effort.
- Rediscover useful things when they become relevant again.
- Safely retire links that are broken, obsolete, or no longer useful.

It should feel like a personal web library, not a productivity system that demands maintenance.

## Product premise

The core value is not “AI organizes bookmarks.”

The core value is:

> Help me remember the useful things I have already found on the web.

AI can help with summaries, grouping, semantic search, and recommendations, but it should be optional and advisory. The product must remain valuable without an AI key.

## Target user

Someone with years of accumulated browser bookmarks who:

- Saves links with the intention of returning to them.
- Works across changing projects and interests.
- Has some folders already, but does not reliably maintain them.
- Wants privacy and control over personal browsing/bookmark data.
- Does not want another subscription service or hosted personal-data silo.

The initial user is comfortable providing their own model-provider API key when they want AI features.

## Initial scope

A browser extension, built for personal use first, with all bookmark data stored locally in the browser.

It should support importing a standard browser bookmark HTML export and exporting a cleaned collection in the same format. This makes it useful during a Chrome-to-Helium transition without requiring permanent integration with either browser.

## Core experience

### 1. Import and establish a baseline

The user imports an existing bookmark HTML file.

The app preserves the original folder hierarchy and creates a safe local snapshot before any proposed change. Nothing is deleted or moved automatically.

It analyzes the collection for:

- Duplicate or near-duplicate URLs.
- Broken links and redirects.
- Empty folders.
- Obvious URL variations pointing to the same destination.
- Likely outdated pages, especially documentation, products, or news-like resources.
- Folders and links with unclear names.

The result is a calm “library health” overview, not an overwhelming backlog.

### 2. Review instead of automatic deletion

The app creates a small, reviewable queue. Every suggestion includes a reason and a clear outcome:

- Keep.
- Archive.
- Merge with duplicate.
- Replace with a newer source.
- Delete.
- Decide later.

Examples:

- “This URL redirects to the same page as another saved bookmark.”
- “This page could not be reached.”
- “You have not revisited this in several years; archive rather than delete?”
- “This documentation is for an older major version.”

The user approves actions individually or in carefully explained batches. The original import stays recoverable.

### 3. Make future saving low-effort

When saving a new page, the extension stores useful context automatically:

- Title and URL.
- Domain.
- Date saved.
- Existing folder, if selected.
- Optional short note.
- Optional local page metadata or excerpt, where available.

The default should be nearly frictionless: save now, sort later.

Rather than forcing tags or folders on every save, it can provide a lightweight “inbox” for uncategorized bookmarks.

### 4. Recall and rediscovery

This is the defining feature.

The app should make bookmarks findable through more than folder navigation:

- Full-text search across title, URL, notes, folder, and metadata.
- Optional semantic search for natural queries such as “that CSS article about selecting previous siblings.”
- Related-bookmark suggestions while viewing a similar page.
- A small periodic rediscovery queue: useful, neglected, or relevant older bookmarks.
- Project/interest collections that group related links without requiring the user to reorganize their permanent folders.

The resurfacing should be quiet and useful, never noisy or guilt-driven.

### 5. AI is optional and user-controlled

AI features are an enhancement, not a dependency.

The user can add their own API key in Settings—initially Claude/Anthropic is a sensible provider—and remove it whenever they want. The key must never be baked into the extension, committed to code, or sent to an application-owned server.

Potential AI features:

- Generate a concise “what this is / why it may matter” description for a bookmark.
- Group similar bookmarks into proposed collections.
- Suggest simple, human-readable folder or collection names.
- Answer natural-language searches across the user’s bookmark library.
- Identify likely redundant, stale, or ambiguous bookmarks.
- Recommend a current authoritative replacement for a dead or outdated link.

AI suggestions must be reviewable and reversible. It should not silently move, rename, or delete bookmarks.

## Privacy principles

- Local-first storage by default.
- No application-operated account or cloud sync in the first version.
- No sale, training use, or secondary use of bookmark data.
- AI requests only happen when the user explicitly enables an AI feature.
- Be transparent about exactly what content is sent to a model provider: ideally URL, title, selected metadata, and user-approved page text only.
- API keys remain in local extension storage and are easy to remove.
- Export must remain possible at any point.

## Product decisions for v1

- Optimize for one person’s existing bookmark export, not team sharing.
- Keep existing folders compatible; do not try to replace folders on day one.
- Favor a review queue over fully autonomous organization.
- Use a shallow organization model: inbox, collections, archive, and existing folders.
- Treat deletion as exceptional; archive is the safe default.
- Build the recall experience before elaborate taxonomy or visualizations.

## Out of scope for v1

- Cloud accounts, collaboration, and shared bookmark libraries.
- Automatic browser-history capture.
- Auto-deleting bookmarks.
- Cross-device sync.
- A complex note-taking product.
- A general-purpose read-it-later service.
- Supporting every browser at launch.

## Success looks like

After importing a messy bookmark export, the user can:

1. Find duplicate, broken, and clearly obsolete links quickly.
2. Review cleanup suggestions without fear of losing anything important.
3. Export a cleaner set of bookmarks for import into a new browser.
4. Save future links without needing to decide on the perfect folder immediately.
5. Later retrieve a useful saved link using a plain-language description rather than remembering its folder or title.

The product succeeds when bookmarks stop being a graveyard and start behaving like a library with a good memory.
