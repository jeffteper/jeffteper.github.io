# jeffteper.github.io

Source for https://jeffteper.github.io, a plain HTML and CSS site with no build step.

- `index.html`: home page
- `shuttle.html`: linked pages
- `style.css`: shared styles

To preview locally, run `python3 -m http.server` and open http://localhost:8000.

When you change `style.css`, raise the number in `style.css?v=5` on every page so browsers load the new styles right away.

The Den's Babylon.js viewer source is in `den-src/`. Run `npm install` and
`npm run build:den` after changing it to rebuild the embedded viewer and walkthrough.
