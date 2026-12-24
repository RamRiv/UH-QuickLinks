# UH QuickLinks

UH QuickLinks is a Chrome extension I made that puts all the main University of Houston links in one place. I got tired of searching for AccessUH, Canvas, and everything else every time I needed them, so now it's just one click from the toolbar.

## What it does

- Search through the links as soon as you open it. It also checks keywords, so typing "fafsa" pulls up Financial Aid and "gym" pulls up Campus Recreation.
- Use the arrow keys to move through results and Enter to open one.
- Pin the links you use the most with the star so they stay at the top.
- Drag links around to put them in whatever order you want. Dragging a link into the Pinned section pins it too.
- Add your own links with the + button, like a specific Canvas course or a club website. You can add search words too.
- The pencil button turns on edit mode, where you can edit or delete links, undo a delete, or reset back to the default list.
- Pick your major and optional minor. Each one adds its catalog page and a personal checklist for the selected catalog year. You can filter the lists, hide marked courses, and filter the checklist.
- Everything saves to your Chrome account, so it carries over to other computers.
- Alt+Shift+U opens it without clicking.

## How to install it

1. Download or clone this repo.
2. Go to `chrome://extensions` in Chrome.
3. Turn on Developer mode in the top right.
4. Click Load unpacked and pick the `UH-QuickLinks` folder (the folder that contains `manifest.json`).
5. Pin it from the puzzle piece icon in the toolbar so it's always there.

## Files

- `manifest.json` has the extension settings, permissions, and keyboard shortcut.
- `popup.html` is the layout of the popup.
- `popup.css` is all the styling (UH red, plus dark mode).
- `popup.js` handles the search, pinning, drag and drop, adding/removing links, and saving.
- `links.js` is the default list of UH links.
- `degree.js` has the major list, catalog-year links, and checklist helpers.
- `degree-data.js` has the unofficial checklist for each undergraduate major and minor, by catalog year.
- `icons/` has the extension icons: `icon16.png`, `icon32.png`, `icon48.png`, and `icon128.png`.

## Changing the default links

The default links are in `links.js`. Each one looks like this:

```js
{ id: "canvas", title: "Canvas", url: "https://canvas.uh.edu/", tags: "courses grades", pinned: true }
```

`tags` are just extra words that help the search find it. After changing the file, reload the extension in `chrome://extensions` and hit Reset to defaults in edit mode so the new list shows up.

## Permissions

It only uses two permissions. `storage` saves your links, major, minor, checklist, and order, and `favicon` shows each site's icon next to its link. Checklist marks are kept on this computer, and they also sync when the list fits in Chrome sync. It doesn't read any websites or collect any browsing data.

The major and minor checklists are personal trackers built from the selected undergraduate catalog year. They do not read your transcript. My Degree Planner and your advisor are the official sources for degree progress.

## Built with

JavaScript, HTML, CSS, and Chrome Extensions Manifest V3.
