# Tweet Removal Tool — repaired version

Chrome/Chromium extension, manifest version **1.0.7**, displayed as **TweetRemovalTool - Pagination Repair**.

This repository preserves the repaired copy the owner reported working, along with earlier repair snapshots. It is not affiliated with X/Twitter. Current compatibility with X has not been re-tested for this publication.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and enable Developer mode.
3. Choose **Load unpacked** and select the repository root (where manifest.json is located).
4. Open your own account on x.com and click the extension icon.

Review the selected posts carefully before confirming deletion. Deleted posts may not be recoverable. No deletion was performed while preparing this repository.

## Files and preservation

- `tweet_removal_tool.js`, `background.js`, `manifest.json`, and icons are byte-identical to the repaired Downloads copy.
- `repair-history/` preserves the original before-fix backup files. Their filenames describe the repair stage; they are not runnable releases.
- `source-manifest.json` records SHA256 hashes of the supplied files.

The tool discovers operations and uses the browser session at runtime. No account credentials are included in this repository. X changes its internal endpoints; past success is not a guarantee of continued compatibility.

## Provenance and licensing

This is a repaired copy of an existing extension. The supplied original archive did not include a license or an upstream repository reference. No new license or authorship claim has been imposed on the original code or icons. Upstream attribution can be added when identified.
