RESLEX STUDIO 1.0.0 — DESKTOP RELEASE
=====================================

A visual website builder for Bootstrap 5 that runs entirely in your browser.
Everything you need is in this folder: no installation, no internet connection
required, no account. Your designs are saved in the browser on your computer.


QUICK START
-----------

1. Install Node.js once (LTS version): https://nodejs.org
   Node.js is only used as a tiny local web server — the app itself runs in
   your browser.

2. Start the app:
     Windows .......... double-click  start-windows.bat
     macOS ............ double-click  start-macos.command
                        (first time: right-click → Open, if macOS blocks it)
     Linux ............ run            ./start-linux.sh

3. Your browser opens at http://127.0.0.1:8080/ — that's it.

Keep the console window open while you work. Close it (or press Ctrl+C) to stop
the app. Nothing is uploaded anywhere: the server only reads files from this
folder on 127.0.0.1.


WHY NOT JUST OPEN index.html?
-----------------------------

The editor renders your page inside an iframe and reads its styles to draw
selection outlines and smart guides. Browsers block that for files opened
directly from disk (file://), so the app needs a local address — that's what
the one-click launchers above give you.


USING THE APP
-------------

* New design (Ctrl+N) — 55 multi-page designs in 12 categories. Pick a design,
  then tick the pages you want: Home is always included, add About, Contact and
  the category page as needed. Every page ships with a working menu.
* Stage — click to select, drag from the left panel to insert, double-click
  text to edit, Alt+click a menu link to jump to that page.
* Smart guides — pink lines appear while dragging to show when the new element
  lines up with its neighbours.
* Pages — panel on the left (Design tab): add, duplicate, reorder, rename.
* Export (Ctrl+E) — self-contained HTML per page, or the whole site with a
  sitemap. Open the exported index.html anywhere, or upload it to any host.
* Save — designs autosave in this browser. Use File → Save Project As… for a
  .rbsx file you can back up or move to another computer.


REQUIREMENTS
------------

* Node.js 18 or newer (only to serve the files).
* A modern browser: Chrome, Edge, Firefox or Safari (last two versions).
* Windows 10/11, macOS 11+, or any modern Linux desktop.


TROUBLESHOOTING
---------------

Port already in use
  The launcher automatically picks the next free port (8080, 8081, …). The
  address it prints in the console is the one to use.

"Node.js was not found"
  Install the LTS build from https://nodejs.org, then run the launcher again
  (on Windows, close and reopen the window so PATH is refreshed).

Blank page or "Failed to load"
  Make sure you opened the address printed in the console
  (http://127.0.0.1:8080/) and not the file directly.

Designs disappeared
  Projects live in this browser's local storage. Clearing site data or using a
  different browser hides them — keep backups with File → Save Project As…


VERSION
-------

1.0.0 — see version.json in this folder for the exact build time.
