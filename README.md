# Family visit site

Static site (GitHub Pages) for Chintu's family visit.

How responses are shared (no accounts, no secrets):
- Forms save to the browser (localStorage) and post to a public ntfy.sh topic (see BACKEND in app.js).
- The Responses tab reads that topic every ~20s (ntfy keeps messages 12h) plus data/responses.json.
- A GitHub Action (.github/workflows/archive.yml, every ~10 min) copies topic messages into data/responses.json so nothing expires.
- To remove an entry for everyone, add its id to data/blocklist.json.

Privacy: anyone with the site link (or the topic name in app.js) can read and post. Don't enter private details.
