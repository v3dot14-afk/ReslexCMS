# Contributing to ReslexCMS

ReslexCMS is a fork of Textpattern CMS 4.9.3 without the plugin system and the
update/version-check machinery, shipping English and Russian only.

* Work in a branch and open a pull request against `main`.
* Keep PHP compatible with the minimum version in `textpattern/lib/constants.php`
  (`REQUIRED_PHP_VERSION`) and follow the existing code style (`phpcs.xml`).
* Add every new interface string to **both** `textpattern/lang/en.ini` and
  `textpattern/lang/ru.ini` (and to `textpattern/setup/lang/*.ini` for the
  installer). Key sets of `en` and `ru` must stay identical.
* After changing any `*.php` or `*.js` file under `textpattern/`, regenerate
  checksums: `php .github/txp-checksums.php ./textpattern`,
  otherwise Diagnostics will report modified files.
* Do not reintroduce plugin loading, remote update checks or other outbound
  "phone home" requests.
* Report security issues privately — see `SECURITY.md`.
