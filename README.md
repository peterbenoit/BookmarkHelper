# Bookmark Helper

Bookmark Helper is a private, local-first Chrome side-panel extension for turning an accumulated bookmark collection into a library that makes sense.

It works directly with the browser's live bookmark tree. It does not treat a bookmark export as the product boundary, and it never deletes bookmarks automatically.

## Current prototype

- Opens as a persistent Chrome side panel.
- Reads the current browser bookmark hierarchy through the Chrome Bookmarks API.
- Maps bookmarks and folders locally.
- Identifies duplicate destinations, vague folder names, and nested paths that may benefit from review.
- Uses Claude to apply a limited set of high-confidence duplicate, title, and existing-folder moves.
- Saves an undo snapshot before every Claude organization run.
- Excludes bookmarklets from all AI analysis and automatic changes.

## Product direction

The intended experience is an AI-assisted organizer, not a conventional bookmark manager or an AI search tool. Claude will eventually propose, and explain, folder renames, merges, collections, safe moves to archive, and restructuring plans. Every material change will remain user-reviewed and reversible.

AI-enhanced research and external link recommendations are deliberately deferred. The core product should first be useful without sending browsing data or queries to any external service.

## Development

```bash
npm install --ignore-scripts
npm test
npm run build
```

For local development, run `npm run dev`. To try the built extension, load the `dist` directory as an unpacked extension in `chrome://extensions`, then click its toolbar icon to open the side panel.

## Privacy

- Bookmark analysis is local by default.
- The extension reads live browser bookmarks only with the `bookmarks` permission.
- No links are deleted; future archival will be an explicit move into a recoverable archive folder.
- Claude will be optional and use a user-supplied API key stored locally.
