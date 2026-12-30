<!--
/**
 * ============================================================
 *  ASTRALENA
 *  Built by X4R1S3 INNOVATIONS
 * ============================================================
 *  Project Name    : ASTRALENA
 *  Developer       : X4R1S3
 *  Copyright       : © 2026 X4R1S3 INNOVATIONS. All Rights Reserved.
 *
 *  NOTICE:
 *  This project is officially registered under X4R1S3 INNOVATIONS.
 *  Unauthorized copying, cloning, modification, redistribution,
 *  or commercial use of this source code, in whole or in part,
 *  is strictly prohibited without prior written permission
 *  from the developer.
 *
 *  By accessing or using this project, you agree to respect
 *  the intellectual property rights of X4R1S3 INNOVATIONS.
 * ============================================================
 */
-->

# Word Chain Dictionary

`words.txt` is the main word list bundled for the Word Chain game. It is
sourced from the MIT-licensed `word-list` package, which in turn identifies
the English word list at https://github.com/atebits/Words/blob/master/Words/en.txt.

`common-words.txt` adds single-word English names, animals, foods, and
geography terms. Both files are merged at startup. Idioms and phrases are not
included because the game accepts single alphabetic words only.

The game reads this file one word per line and filters entries to lowercase
ASCII words from 2 through 30 letters at startup.