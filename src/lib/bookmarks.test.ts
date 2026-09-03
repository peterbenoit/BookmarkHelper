import { describe, expect, it } from "vitest";
import { analyzeLibrary, apiKeyPreview, bookmarksToArchive, libraryFromTree, parseOrganizationPlan } from "./bookmarks";

describe("live Chrome bookmark library", () => {
  it("turns Chrome's tree into a library without needing an import", () => {
    const library = libraryFromTree([{ id: "0", title: "", children: [{ id: "1", title: "Design", children: [{ id: "2", title: "CSS guide", url: "https://example.com/css" }] }] }]);

    expect(library.folders).toEqual([{ id: "1", name: "Design", path: ["Design"] }]);
    expect(library.bookmarks[0]).toMatchObject({
      id: "2",
      title: "CSS guide",
      folderPath: ["Design"],
    });
  });

  it("finds duplicates and folders with unclear, nested structure", () => {
    const library = libraryFromTree([{ id: "0", title: "", children: [
      { id: "1", title: "Stuff", children: [{ id: "2", title: "A", children: [{ id: "3", title: "Original", url: "https://example.com/a" }, { id: "4", title: "Copy", url: "https://example.com/a" }] }] },
    ] }]);

    const health = analyzeLibrary(library);

    expect(health.duplicateGroups).toHaveLength(1);
    expect(health.vagueFolders.map((folder) => folder.name)).toEqual(["Stuff"]);
    expect(health.deepFolders.map((folder) => folder.name)).toEqual(["A"]);
  });

  it("keeps the selected duplicate and archives every other copy", () => {
    const group = [
      { id: "1", title: "Original", url: "https://example.com", folderId: "a", folderPath: ["A"], isBookmarklet: false },
      { id: "2", title: "Copy", url: "https://example.com", folderId: "b", folderPath: ["B"], isBookmarklet: false },
    ];
    expect(bookmarksToArchive(group, "1").map((bookmark) => bookmark.id)).toEqual(["2"]);
  });

  it("never exposes a full stored API key in the interface", () => {
    expect(apiKeyPreview("sk-ant-api03-secret-value")).toBe("••••alue");
  });

  it("accepts a fenced organization plan with duplicate, rename, and move actions", () => {
    expect(parseOrganizationPlan("```json\n{\"duplicates\":[{\"url\":\"https://example.com\",\"keepId\":\"1\"}],\"renames\":[{\"id\":\"2\",\"title\":\"Useful title\"}],\"moves\":[{\"id\":\"3\",\"parentId\":\"folder-4\"}]}\n```")).toEqual({ duplicates: [{ url: "https://example.com", keepId: "1" }], renames: [{ id: "2", title: "Useful title" }], moves: [{ id: "3", parentId: "folder-4" }] });
  });

  it("keeps bookmarklets out of AI cleanup analysis", () => {
    const library = libraryFromTree([{ id: "0", title: "", children: [{ id: "1", title: "Tools", children: [
      { id: "2", title: "Run tool", url: "javascript:alert('hello')" },
      { id: "3", title: "Run tool copy", url: "javascript:alert('hello')" },
    ] }] }]);

    expect(library.bookmarks.every((bookmark) => bookmark.isBookmarklet)).toBe(true);
    expect(analyzeLibrary(library).duplicateGroups).toEqual([]);
  });
});
