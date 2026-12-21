Gazette admin-side theme for ReslexCMS

The admin side in the style of the "Reslex Gazette" front-end theme
(textpattern/setup/themes/reslex): white paper, black ink, red accents,
serif headlines, small letter-spaced capitals, square corners and double
rules. The control panel and the visitor's cabinet on the site look the same.

Gazette is the default admin theme of ReslexCMS since 0.2.1.


== How it is built ==

Gazette extends the Hive theme (class gazette_theme extends hive_theme) and
uses Hive's stylesheet, scripts and images, so the 'hive' directory must stay
installed. Its own files only restyle Hive:

    assets/css/gazette.css   colours (Hive --clr-* and core --txp-* variables)
                             and component styles; loaded after Hive's CSS
    assets/js/gazette.js     black & white mode
    assets/img/favicon.svg   the red "R" mark of the site

There is no dark mode. Instead the header has a "B/W" switch: the black and
white mode of the site. Both use the same localStorage key (reslex_bw), so
the choice is shared by the site and the admin side in the same browser. The
key used before 0.5.0 (rellex_bw) is still read and written, so the choice
survives the update.


== Installation ==

The theme ships with ReslexCMS. To switch themes: Admin -> Preferences ->
Admin-side theme.


== Customisation ==

As with Hive, you can add your own rules: create assets/css/custom.css and
assets/js/custom.js in this directory, or name other files with the
admin_custom_css / admin_custom_js constants in config.php.


== Licence ==

GNU General Public License, version 2, like ReslexCMS and Textpattern.
