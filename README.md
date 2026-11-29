# Picalex HQ

A photo sizing and finishing tool for Instagram, TikTok and Facebook. It runs in the browser. Photos are never uploaded.

## What it does
- Resize and crop for Story, Reels, Portrait, Square, TikTok and Facebook, or any custom size.
- 17 filters, 306 one-tap effects, 5 Looks, 8 frames, 12 adjustment sliders.
- 36 tools: Tune, Curves, HSL, Crop, Rotate, Selective, Brush, Healing, Lens Blur, Text, Layers and Stickers, Double Exposure, Effect Stack with 353 effect types and 159 presets, and more.
- Collage maker with 10 layouts.
- Undo and redo for every change, 50 steps.
- English and Arabic with full right-to-left layout. The browser language is used the first time, then the choice is saved.
- Mobile and Desktop views with a switch. The choice is saved.
- Dark theme by default, light theme available.

## Setup
    npm install
    npm run build        # writes dist/
    npm test             # unit tests with fixture images (Node 20+)
    npm run test:e2e     # browser tests (needs /usr/bin/google-chrome)
    npm run parity       # pixel comparison against the old site (needs the old files in /tmp/p)

## Deploy
Static files only. Upload the contents of `dist/` to the root of the GitHub Pages repository. See docs/FILE-STRUCTURE.md for the file list.

## Docs
- docs/FEATURE-CHECKLIST.md: every old feature and how it was checked
- docs/DESIGN-NOTE.md: the visual direction
- docs/FILE-STRUCTURE.md: where things live
- docs/CHECKLISTS.md: breakpoints, accessibility, copy, performance

## Notes
- Real-phone testing and a native Arabic read are still to do.
- The effect and preset names, and the Effect Stack slider labels, are English in Arabic mode.
