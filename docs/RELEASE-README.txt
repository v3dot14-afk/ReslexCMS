RESLEX STUDIO 1.0.0
===================

A visual website builder for Bootstrap 5 that runs in your browser.
It is a single HTML file: double-click it and the app opens. No installation,
no Node.js, no command line, no server, no account, no internet connection.
All your designs are stored in the browser on your computer.


HOW TO START
------------

1. Unzip the archive (or use the folder as-is).
2. Double-click   index.html
   The app opens in your default browser. That's all.

That's it — there is nothing to install and nothing to run in a terminal.


WHERE YOUR WORK IS SAVED
------------------------

Designs autosave in the browser (local storage) every few seconds, and the
last one reopens next time. Because of that:

* Use the same browser on the same computer to find your designs again.
* Clearing browser data deletes them — keep backups with
  File → Save Project As… (a .rbsx file you can move anywhere).
* Books: New Design -> Books (Novel, Fixed-Layout Report, Poetry). The Book panel
  (left, bottom tabs) holds metadata, layout and chapters; File -> Export book
  (.epub) writes an EPUB 3 archive; Open .epub edits a finished book.
* The interface has a light and a dark theme (the sun/moon button, top bar).
* All panel borders can be dragged; double-click a border to reset it.
* To export the website: Ctrl+E → "Export N pages (.zip)". The archive holds
  index.html, about.html, contact.html and so on — unzip it and open index.html;
  the menus work between pages. "Active page only" exports a single .html file.
  A toast always reports the result (pages + size), so you can tell whether the
  download started.


WHAT'S INSIDE
-------------

* Smart guides — pink lines while dragging show when elements line up
* 55 multi-page designs in 12 categories; pick which pages to build
  (Home is always included, add About, Contact and the category page)
* Working menus: Alt+click a menu link in the editor to jump to that page,
  and the Preview follows links like a real website
* 195 components, 32 blocks, 28 themes, 57 Google Fonts
* Visual style editor with breakpoints, linked components, multiple CSS files
* CMS collections with loops and field binding
* Export self-contained HTML (Ctrl+E) — open it anywhere or upload to any host


NOTES
-----

* Tested in Chrome, Edge and Firefox. Safari may restrict some downloads —
  if Export does nothing, try Chrome or Edge.
* Web fonts (Google Fonts) need internet. Everything else works offline; the
  editor, all designs and all themes are inside the file.
* Browsers block a few file-system features for pages opened from disk. The
  app handles that: themes are bundled inside index.html, so the editor, preview
  and export are fully styled offline.
* Exporting several pages produces ONE .zip (browsers block "multiple downloads",
  so separate files would silently fail). Unzip it before opening.
* To run it from a web address instead, drop this folder on any static host.


TROUBLESHOOTING
---------------

Nothing happens on double-click
  Your system may open .html in an editor. Right-click → Open with → your browser.

Blank page
  Use a recent Chrome, Edge or Firefox. Very old browsers are not supported.

Icons look like empty squares
  The icon font failed to load — reload the page (Ctrl+R).

Designs are gone
  Designs live in this browser's local storage. Another browser, another
  profile, or cleared site data means a different (empty) storage.


VERSION
-------

1.0.0 — see version.json in this folder for the exact build time.
