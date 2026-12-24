# jeffteper.github.io

Source for https://jeffteper.github.io, a plain HTML and CSS site with no build step.

- `index.html`: home page
- `about.html`, `projects.html`: linked pages
- `style.css`: shared styles

To preview locally, run `python3 -m http.server` and open http://localhost:8000.

When you change `style.css`, raise the number in `style.css?v=4` on every page so browsers load the new styles right away.
