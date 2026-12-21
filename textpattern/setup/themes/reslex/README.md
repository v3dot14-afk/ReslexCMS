# Reslex Gazette — front-end theme of ReslexCMS

Newspaper-style theme «Реслекс · The Reslex Gazette». It is the default public
theme of a fresh ReslexCMS installation and comes with initial content
(articles in `articles/`, sections, categories, links and prefs in `data/`).

## What is where

| Part | Templates |
|------|-----------|
| Front page (issue): leader, RustDesk session card, support desk, workshop | `pages/default.txp`, forms `rx_front_*`, `rx_shop_*` |
| Notes, FAQ, workshop and support articles; search | `pages/archive.txp`, `forms/article/*` |
| Members' account: tickets, chat, profile, log in, registration | `pages/account.txp` (`<txp:member_account />`) |
| Privacy policy (`/privacy/`), generated from Preferences → Privacy; linked from the footer | `pages/privacy.txp` (`<txp:privacy_policy />`) |
| 360° panoramas (`/panorama/`, `/panorama/?pano=ID`) | `pages/panorama.txp` |
| Gaussian splats (`/splat/`, `/splat/?splat=ID`), workshop strip | `pages/splat.txp`, form `rx_splat_strip` |
| Live weather in the masthead (Open-Meteo, Preferences > Weather) | form `rx_masthead` (`<txp:weather />`), `reslex.js` |
| Masthead, navigation, drawer, footer | forms `rx_top`, `rx_masthead`, `rx_navigation`, `rx_drawer`, `rx_footer` |
| Settings: Telegram name, city, issue number | form `rx_config` |

The texts of the leader, the workshop and the FAQ are ordinary articles in
the sections `support`, `studio` and `faq` (the front page finds them by
their URL-only titles: `lead`, `what-i-fix`, `photo`, `style`, `pano`, `scan`,
`splat`, `laser`, `cnc`), so they are edited on the Write panel.

The support desk is server-side: `<txp:ticket_form />`, `<txp:ticket_list />`,
`<txp:member_account />` and `<txp:chat_button />` — tickets and chat are
for registered members only.

## Assets

`assets/js/reslex.js` (theme script) and `assets/fonts/` (Marck Script,
SIL Open Font License 1.1, see `assets/fonts/OFL.txt`) are static files,
served from `themes/reslex/assets/` of the site. The setup copies this
theme folder to `themes/reslex/`; on an existing site copy the folder there
yourself and import the theme on the Themes panel. No web fonts CDN and no
analytics; the only third-party requests are OpenStreetMap tiles of the
panorama map (and superspl.at scenes, when a splat links to one). The
weather is fetched by the site itself, not by the visitors' browsers.

After editing `assets/js/reslex.js` change `rx_version` in the form
`rx_config`, so that browsers fetch the new file.
