# College-Town Home Sales

**Live site:** https://aozdaryal.github.io/BDI475-Website-Project/

An analysis of 35,442 home sales closed between March 2023 and March 2026 in 18 cities near 11 university campuses, from Champaign-Urbana to Davis. Built for the BDI 475 final project (Website Project, Part 2) at the University of Illinois.

## What the site answers

The site answers ten business questions, each in its own section with a written answer and a chart:

| | Question | Answer |
|---|---|---|
| Q1 | Which city has the highest median sale price? | Davis, CA, at $889,000 |
| Q2 | Using all rows, which city's mean is furthest above its median? | Athens, GA, at 32.8%, driven by one $81,510,000 sale |
| Q3 | How do city rankings by mean price change under the price rule? | Athens falls 9th → 11th; Madison and State College each rise one place |
| Q4 | Which campus area's median price rose most from 2024 to 2025? | Illinois, +7.6%. UNC Chapel Hill (−4.6%) and UC Davis (−1.7%) fell |
| Q5 | Which campus areas sell fastest and slowest? | Georgia is slowest at 27 days. Illinois, Michigan, Virginia and Wisconsin tie for fastest at 7 days |
| Q6 | Which campus areas have the highest and lowest tax burden? | Illinois is highest at 1.93% of sale price; Purdue is lowest at 0.63% |
| Q7 | For a chosen bedroom count, which city has the lowest median price? | Recalculates live from the visitor's input |
| Q8 | For a chosen price range, which city sells fastest? | Recalculates live |
| Q9 | For a chosen city and year, how many sales happened each month? | Recalculates live |
| Q10 | For a chosen campus area, budget and bedroom minimum, how far from campus are the homes? | Recalculates live |

The site also includes:

- **Explore section:** filters for campus area or city, year, bedrooms, price, distance to campus (a slider kept in sync with number boxes), and garage, basement and fireplace (Any, Yes, No or Unknown), with key numbers that update as the filters change.
- **Map:** a clickable map of the 18 cities that filters the page.
- **Comparison:** two markets side by side.
- **Table:** a sortable table of every market.
- **Shareable links:** every setting is saved in the page address.
- **Insights:** two essays, one on a data-quality problem and one on working with a coding agent.
- **Data & methods:** the rules behind every number.
- **Display:** light and dark modes, and a layout that works on phones.

## Rules behind the numbers

- **Price rule.** A valid price is a `sale_price` from $10,000 to $5,000,000, inclusive. This leaves out 40 sales under $10,000 (one at $0) and 31 over $5,000,000 (up to $81,510,000). Q2, the first ranking in Q3, and Q9 use all rows, as those questions ask.
- **Campus area and city.** A campus area is the `university` column. A city is city and state together, such as "Champaign, IL".
- **Days on market** is `contract_date` minus `list_date`, only for sales with both dates. A blank date is never treated as zero.
- **Year and month** come from `sale_date`.
- **Medians and ranges.** Every figure is a median unless a question asks for a mean. Ranges include their end values.
- **Ties.** Tied cities and campus areas are all reported.
- **No deduplication.** `listing_id` is the key. No rows are removed for sharing a street address.
- **Missing values.** Blank garage, basement and fireplace values are treated as Unknown, never as No.
- **Price per square foot** uses only homes of 300 sq ft or more.
- **Q6 tax rule.** Q6 uses only tax amounts above 0 and below 10% of the sale price.

## How it was built

The site was built with **Claude Opus 5.5** as the coding agent: I directed the work, made the analysis and design decisions, and reviewed each round. It is plain HTML, CSS and JavaScript, with no build step.

- `scripts/build_site_data.py` reads `data/college_town_home_sales.csv` with pandas and writes two files:
  - `data/site_rows.json`: one entry per sale, which the browser uses for the filters and Q7–Q10.
  - `data/site_answers.json`: the answers to Q1–Q6 and the numbers behind the P1 insight.
- `index.html`, `assets/style.css` and the modules in `assets/js/` make up the site.
- Charts use [Chart.js](https://www.chartjs.org/) 4.6.1 and the map uses [Leaflet](https://leafletjs.com/) 1.9.4, both saved in `assets/vendor/`.
- The map draws state outlines from `assets/geo/us-states.json`, made by `scripts/build_us_map.py` from the US Census Bureau's 2017 cartographic boundary files as packaged in [us-atlas](https://github.com/topojson/us-atlas). It needs no tile service or API key.
- Text is set in Inter and Source Serif 4, free Google Fonts under the SIL Open Font License, served from `assets/fonts/`.
- GitHub Pages publishes the repository on every push to `main` (`.github/workflows/pages.yml`).

To rebuild the data files after changing the script, run this from the repository root (needs Python 3 and pandas):

```
python scripts/build_site_data.py
```

### How the numbers were checked

- **Q1–Q6:** every figure was recomputed independently with SQL on `data/college_town_home_sales.sqlite`, and all of them match.
- **Q7–Q10:** these were tested in the browser at more than 100 random settings against a separate pandas calculation, including edge cases such as prices outside the rule and partial years, with no mismatches.

The commit history shows the work in rounds: a first working version, three design rounds, and fixes.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.
