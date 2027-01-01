# Blue Wave holiday website previews

Linked from the Blue Wave card. These are website demonstrations, not verified bundled video previews or controls in the Windows app. No application binaries, download URLs or hosting configuration change.

## Original media

Owner-supplied October 17 videos, visually checked. Silent H.264/MP4 derivatives at 1280px width, CRF 25, fast-start metadata. JPEG posters come from the videos. Halloween crops the bottom 28 pixels to remove a desktop taskbar. New Year countdown is baked into the artwork.

| Asset | Original filename | Source SHA-256 |
| --- | --- | --- |
| halloween | ghosts_drifting_over_waves_80494_Kling_30_.mp4 | 34cd8903881914d716c143f3acc57431143380ac1c9e870efb4e09066675ce23 |
| christmas | ghosts_drifting_over_waves_26841_Kling_30_.mp4 | 520b5b8594a82df69dc5871d744d8c2661de1af4d01441b368330cb21e8f4166 |
| new-year | ghosts_drifting_over_waves_46104_Kling_30_.mp4 | 122780a0c1479718d0e08885855afbd672650335a784440a9cbb67cb1c107412 |

## Behavior

Midnight Wave is the featured New Year's 2027 gallery after the owner-approved
handover. Frozen Wave remains selectable as the Christmas feature. Before
approval, retain the existing Christmas production deployment. The featured theme is explicitly
declared by the gallery element's `data-default-theme` and appears first in
the HTML and holiday navigation. It also determines the static Open Graph and
Twitter artwork, title, description and image alternative text. The default
does not depend on the viewer's clock. Valid holiday hashes override the
default in the browser; empty or unrecognized hashes return to the feature.
Hash fragments are not sent to the web server, so social scrapers still see
the featured page metadata regardless of the selected hash. Native links
support direct links and browser history. Native video controls, no autoplay, no loops, preload none. Switching themes or hiding the tab pauses playback. All three sections remain visible without JavaScript. No trackers or external embeds.

## Browser verification

Run the dependency-free checks first: `node --test tests/holiday-gallery-seasonal.cjs`.
These check the declared feature, static social metadata, original Git blob
hashes, controls, deep links and mocked pause/history behavior.
For this handover set `HOLIDAY_EXPECTED_DEFAULT=new-year` (PowerShell:
`$env:HOLIDAY_EXPECTED_DEFAULT = 'new-year'`). CI enforces this exact stage.
After reversing the handover on main, set it to `christmas` instead.

Run `npm install --no-save --package-lock=false playwright@1.56.1`, then
`npx playwright install chrome` if Chrome is not already installed (Linux CI
uses `--with-deps`). Serve the working tree with
`python3 -m http.server 8765 --bind 127.0.0.1` (Windows: `py -3 -m http.server
8765 --bind 127.0.0.1`) and run `node tests/holiday-gallery.cjs` in another
terminal. Set `HOLIDAY_BROWSER_CHANNEL=msedge` to try installed Microsoft Edge.
Screenshots are written to the OS temporary directory.

The browser test supports the V4 homepage and its Classic desktop as well as
the Alpha 2 desktop homepage. It retains the existing Blue Wave 4.1 download
and simulator controls checks. For an uncommitted preview, serve the working
tree directly: the Workers staging script archives Git HEAD, not uncommitted
edits. Never deploy this staging package.

The test deliberately uses the branded Chrome channel: Playwright's bundled
Chromium headless shell does not support these original H.264 previews. The
diagnostic run returned HTTP 200 for the MP4 but empty H.264 `canPlayType`,
`readyState: 0`, `networkState: 3`, and no decoded video frames. This is a test
browser codec limitation, not evidence that the artwork needs re-encoding.
See https://playwright.dev/docs/browsers#media-codecs.

The suite fails if codec support is missing and still requires real video
time advancement and decoded dimensions for each theme at desktop, tablet,
and mobile viewport widths. Failure output includes media/network diagnostics;
screenshots cover each theme and width. This is automated desktop Chrome
viewport testing, not physical-device or production-deployment verification.

## Handover verification and rollback

Use the supplied main or Alpha 2 patch only in a clean local checkout matching
the recorded baseline. Main rollback reverses the handover patch and restores
PR #39's Christmas feature and social metadata, without touching the six media
files. On Alpha 2 the full compatibility patch reverses to its original
Halloween default; reverse the main seasonal-only patch instead to retain
PR #39 compatibility with Christmas selected. Never deploy before approval.
