# Jingxu Gu’s academic website

## Build and preview

Use Node.js 20+ (CI uses 22). The Markdown and YAML parsers are vendored.
No package installation or font download is needed.

```sh
node build.cjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local homepage](http://127.0.0.1:8000/). Rebuild after editing.
Serve only `dist/`. GitHub Pages and the [Tencent deployment script](deploy/README.md)
both run the build automatically. The Tencent server itself needs no Node runtime.

## Content

- Edit `md/<section>.md` and `md/config.yml`. The build renders these trusted
  inputs into `layout.html` for the homepage and four `/pages/<section>/` routes.
- Use level-three date headings such as `### 2026.06` on timelines.
- Inline math (`$x^2$`, `\(x\)`) and display math (`$$x^2$$`, `\[x\]`)
  trigger the local MathJax loader only on the relevant pages. Code spans
  and fenced code do not trigger it.
- Use root-relative URLs. For project entries, put the image or video
  in the list item alongside its description, for example:

```md
- ![Project photo](/assets/photos/example.webp) **Title**\
  Description.

- <video src="/assets/media/example.mp4"></video> **Title**\
  Description.
```

## Assets

Edit source files, never fingerprinted files in `dist/`. Keep the stable
`assets/pdf/cv_en.pdf` URL when updating the CV. The avatar and favicon
are checked-in derivatives. To regenerate them from the originals, use:

```sh
ffmpeg -i assets/photos/photo.jpeg -vf scale=480:-2:flags=lanczos -frames:v 1 -c:v libwebp -quality 85 -compression_level 6 assets/photos/avatar.webp
ffmpeg -i assets/hat.ico -vf scale=64:64:flags=lanczos -frames:v 1 assets/hat.png
```

The original TTFs and upstream license information stay in the source tree.
The browser uses WOFF2 files only for text. To convert an updated font,
run `python -m fontTools.ttLib.woff2 compress -o name.woff2 name.ttf`
with FontTools and Brotli installed. Keep the matching URL in
`static/vendor/fonts/fonts.css`. The build fingerprints CSS after resolving
font URLs, so changes propagate to the HTML links.
