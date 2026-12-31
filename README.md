# Pressparency

A static news site in English, French and Arabic, built with
[Hugo](https://gohugo.io) (extended edition, version pinned in
`.github/workflows/deploy.yml`).

```
hugo server        # preview on http://localhost:1313, shows unreviewed posts
hugo --minify      # production build in public/, leaves them out
```

## Where things are

| Path | What |
| --- | --- |
| `content/<lang>/posts/` | Articles |
| `content/<lang>/how-we-work.md`, `corrections.md`, `contact.md` | Pages whose text is still to come |
| `i18n/<lang>.toml` | Every interface text. French and Arabic are provisional |
| `assets/images/` | Article images |
| `assets/css/main.css`, `assets/js/` | Styling and behaviour |
| `layouts/_partials/func/` | The rules: front-page ranking, sections, held posts |

## Front matter of an article

Only `title`, `date` and `needs_review: false` are needed. Without that last line an
article is held back, as with `needs_review: true`. `layout` is ignored.

```yaml
title: "Headline"
date: 2026-12-24T09:30:00Z     # with a time: it is shown (in UTC) and sorts same-day stories
description: "One or two sentences, used as the deck line."
tags: ["Tag"]                  # one shared tag links two articles under "More on this story"
importance: 9                  # position on the front page, loses 1 point every 12 hours
needs_review: false            # only this exact value publishes the article
section: world                 # world | tech | finance | sport; anything else shows under World
basis: media                   # media | primary (official source: shown in The Record)
translationKey: some-key       # the same in each language version
sources:
  - name: "Name shown to readers"
    url: https://example.com/
    type: media                # media | official
image:
  src: images/file.jpg         # in assets/, or in the article's own folder
  alt: "What the picture shows"
  kind: photo                  # photo | illustration (labelled as AI-generated)
  credit: "Name"
  licence: "CC BY 4.0"
```

The `sources` list opens from the "Sources (N)" button under the headline. A list of sources at
the end of the text is left out of the page when the button already has all its links; it stays
when it names anything else. `data/source-names.toml` holds the short name of each site.

The second story on the front page shows the opening of its text, 60 to 80 words, in place of
the description. An article without an image leaves no space for one.

## Common tasks

Host the fonts yourself: see `layouts/_partials/fonts.html`.

Move to another host: change `baseURL` in `hugo.toml` and replace
`.github/workflows/deploy.yml`. The host must serve `public/` and use
`404.html` for unknown addresses.
