# Generated data

This branch holds the files that the workflows on `main` generate from
[leanprover-community/physlib](https://github.com/leanprover-community/physlib), laid out as
`pipeline/` is on `main`. The site's build (`deploy.yml`) puts this branch over `pipeline/`
and runs `pnpm import-data`.

| File | Made by |
|---|---|
| `data/TODO.yml` | `docs.yml` (the Lean TODO list, from the docs build) |
| `data/APIMap.json`, `data/RoadmapNativeFolders.json`, `data/RoadmapNativeDeclarations.json`, `public/roadmap-view/native-contributors.json` | `data.yml` (API maps and the Globe) |
| `data/Growth.json`, `data/References.json`, `public/my_graph.dot` | `data.yml` |
| `data/monthly-updates/*.json`, `public/monthly-updates/*.pdf` | `monthly.yml` |

Some generators read their own previous output, so this branch is never rebuilt from
nothing. Do not edit it by hand; change the generators on `main` instead. It started from
kernel-science/physlib-website's data at 73c407ee392e8bdba5331651df71c035cfa26ae7.
