# Noitas blog

A personal blog built with Hugo and the PaperMod theme. Live at https://blog-6oc.pages.dev. Pushing `main` publishes it in under a minute.

## When the author says "push this blog"

They paste rough notes, usually about a book. Turn the notes into a post and put it live in one go:

1. Work out the section. Notes about a book go in `content/books/`. If it isn't clear, ask.
2. Write the post. For Books, follow the format below exactly.
3. Build with `hugo`, then check the page on desktop and phone width, in light and dark.
4. Compare the text on the built page with the notes. Every word must match.
5. Commit, push `main`, and check that the live page and its picture load. A new picture can give a 404 for the first few seconds.
6. Reply with the link. If something in the notes looks like a slip, mention it there and leave the post as it is.

## The author's words

Never change them, in any section. No rewording, no spelling or grammar fixes, no fact corrections, no extra sentences. Copy the text from the notes; don't retype it.

What you add is the shape: title, one-line description, headings and paragraph breaks.

## Books posts (this format is for Books only)

Model to copy: `content/books/dante-inferno-canto-1/index.md`.

- One folder per post: `content/books/<slug>/index.md`, with its picture beside it.
- Front matter: `title`, `date` (+05:30, never in the future or Hugo skips the post), `slug` (same as the folder), `description` (one plain line), `tags`. A hashtag at the end of the notes, like `#DANTE`, becomes a tag and is left out of the text.
- Open with the first paragraph and no heading above it; it gets the big red first letter.
- Then short sections with plain `##` headings that say what happens, like "Meeting Virgil". Split a long paragraph where the scene changes, without touching a word.
- Exactly one picture, next to the part it shows. Use a real painting or engraving that is in the public domain, or the cover of the edition if the notes talk about it. Never anything made by AI. Check the artist, date and licence at the source (Wikimedia Commons is good).
- Save the picture as webp, at most about 1300px on its long side, with margins and printed captions cropped off. Add it with its credit:

  ```
  {{< painting src="three-beasts.webp" title="Dante Running from the Three Beasts" by="William Blake, 1824–27" alt="What the picture shows" >}}
  ```

  Add `size="small"` for a book cover.

### The Dante series

One canto a day. Title: `Inferno, Canto N: <short name>`. Slug: `dante-inferno-canto-N`. Tag: `dante`. Gustave Doré engraved scenes for the whole of Inferno, and William Blake and Stradanus (Jan van der Straet) painted or drew many of them; prefer a colour painting when there is a good one.

### Books design: leave it as it is

The Books look is finished and the author's favourite: green desk, an open book with a contents page, cream paper, the drop cap, old-style lettering, the shelf. It lives in `assets/css/extended/4-books.css` and `layouts/books/list.html`. Don't restyle it, and don't use it in other sections.

The shelf holds only *The Divine Comedy*. Add a book only when the author asks; it's one line in `content/books/_index.md`.

## Other sections

Each has its own look, so nothing from the Books format carries over except the rule about the author's words.

- Programming: a laptop that opens on an editor. No Linux desktop theme.
- Game Dev and the home page: pixel art.
- My Life: a notebook.

The blog is about the writing. The game stays on `/play/`, linked from the footer, and off the home page and the menu.

## Working on the code

- Never edit `themes/PaperMod`; override it in `layouts/` and `assets/css/extended/`.
- Cloudflare builds with Hugo 0.147.7, which can be older than the local one.
- `skills/SKILL.md` is a general guide for designing landing pages. It says to generate images and rewrite copy; neither applies to this blog. Where the two disagree, this file wins.
- The repository is public. Keep private details out of it, and strip location data from photos.
