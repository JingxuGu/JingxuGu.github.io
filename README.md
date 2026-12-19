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

- <video src="/assets/media/example.mp4" poster="/assets/photos/example.webp" controls></video> **Title**\
  Description.
```

## Assets

The RoboMaster demo keeps the full 1920×1080 frame. The web copy uses
Fast Start and gives extra encoding quality to the labels and Jetson board.
The original is only requested when the visitor opens its separate link.
To regenerate the web version and poster from the original:

```sh
ffmpeg -i assets/media/yolo26.mp4 -vf "addroi=x=624:y=180:w=624:h=336:qoffset=-0.19,addroi=x=560:y=624:w=784:h=456:qoffset=-0.1" -an -c:v libx264 -preset slow -threads 8 -crf 22 -maxrate 3300k -bufsize 3600k -pix_fmt yuv420p -movflags +faststart assets/media/yolo26-1080p.mp4
ffmpeg -ss 1.3 -i assets/media/yolo26.mp4 -frames:v 1 -c:v libwebp -quality 88 -compression_level 6 assets/photos/yolo26-1080p.webp
```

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
