# AQLO Studio

A packaging design studio for the AQLO Pocket Lab kit (Batch 001): wipes, face wash, mist, gel and the travel pouch.

**Open it:** https://cherrelletqrwork-png.github.io/aqlo-studio/

- Design the artwork in 2D and see it on true-to-size 3D models straight away.
- Change colours, words, fonts (including calligraphy), finishes (gold or silver foil, emboss, spot gloss), sizes and materials.
- Turn every product a full 360°, open the caps and lid, and check the kit fits the pouch.
- Export 3D pictures, print artwork and a supplier spec sheet.

The site opens on **the design wall**, a gallery of everyone's drafts:

- Press **Save to gallery** in the design screen to save your draft under your name. Everyone with the link can see it.
- Open your own drafts to keep working on them. Only the browser that saved a draft can change or delete it.
- Open anyone else's draft as a copy. Their draft never changes.
- To bring in a design from elsewhere, use **Bring in a design file** (a `.json` from **File → Download design file**).

Drafts are stored in a free Supabase database. `supabase-setup.sql` creates the table and the rules that keep each person's drafts their own.

## For developers

`index.html` in the root is the built, single-file site. The source code is in `source/` (React, TypeScript, Tailwind, shadcn/ui, three.js). To rebuild:

```
cd source
pnpm install
pnpm exec parcel build index.html --dist-dir dist --no-source-maps
pnpm exec html-inline dist/index.html > ../index.html
```
