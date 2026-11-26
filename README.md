# AQLO Studio

A packaging design studio for the AQLO Pocket Lab kit (Batch 001): wipes, face wash, mist, gel and the travel pouch.

**Open it:** https://cherrelletqrwork-png.github.io/aqlo-studio/

- Design the artwork in 2D and see it on true-to-size 3D models straight away.
- Change colours, words, fonts (including calligraphy), finishes (gold or silver foil, emboss, spot gloss), sizes and materials.
- Turn every product a full 360°, open the caps and lid, and check the kit fits the pouch.
- Export 3D pictures, print artwork and a supplier spec sheet.

Everyone starts from the board's chosen design. Your changes are saved only in your own browser, so nobody else sees them and you don't see theirs. To keep or share a design, use **Save → Download design file** and send the file.

## For developers

`index.html` in the root is the built, single-file site. The source code is in `source/` (React, TypeScript, Tailwind, shadcn/ui, three.js). To rebuild:

```
cd source
pnpm install
pnpm exec parcel build index.html --dist-dir dist --no-source-maps
pnpm exec html-inline dist/index.html > ../index.html
```
