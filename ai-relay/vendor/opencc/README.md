# OpenCC conversion data

`dictionary.mjs` contains the first candidate for each entry in `STCharacters.txt`
and `STPhrases.txt` from [OpenCC ver.1.1.9](https://github.com/BYVoid/OpenCC/tree/ver.1.1.9/data/dictionary).
Source SHA-256 hashes are recorded in the generated module. Comments and alternative
candidates were removed; dictionary values are otherwise unchanged. Licensed under
Apache-2.0; see LICENSE. No OpenCC runtime or npm dependency is installed.

The Worker applies longest phrase matching, then character fallback. Domain terms
are protected in `../../traditional.mjs`. This handles script conversion, not all
Taiwan vocabulary preferences or semantic ambiguity; Kurt should check real output.
