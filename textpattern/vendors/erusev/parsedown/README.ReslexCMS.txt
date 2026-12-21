Parsedown 1.8.0 (https://github.com/erusev/parsedown), MIT.

Local change: the three "?array $X = null" parameter types in blockList(),
blockSetextHeader() and blockTable() were reduced to "$X = null" so the
library keeps working on PHP 5.6-7.0 (ReslexCMS requirement), and stays
free of PHP 8.4 implicit-nullable deprecations.
