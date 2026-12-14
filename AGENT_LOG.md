# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Agent used for every entry: Claude (Anthropic).

## 2026-11-18: Reading the assignment and planning the site

- **Asked:** "I have a Website Project in my BDI475 course due tomorrow evening. AI use is fully allowed and encouraged. I have saved a pdf of the instructions page posted on canvas within my BDI475 folder for you to view and understand the full rubric, scope, instructions, directions, resources, etc. required/suggested to complete the assignment. I haven't fully read through it so first breakdown exactly what this assignment is, what its asking for, and how we'll approach doing it. Then walk through the steps we'll take to complete it, and then let's begin on it. Ask me any and all questions you may have."
- **Agent produced:** A summary of the assignment, its 3-part rubric and the steps to finish it. It read the starter template's `AGENTS.md` and `docs/data_description_sheet.md`, profiled the data, and asked me four questions.
- **Checked or changed:** I made the four decisions. I would create the repository myself. The site would be a market explorer. The price rule would be $10,000 to $5,000,000. The site would stay general, since the Part 2 questions are not out yet. I then created this repository from the template, turned on GitHub Pages, ran the publish workflow and listed the site in the About section (setup steps 1 to 3).

## 2026-11-18: Building the market explorer

- **Asked:** "here's my repo link: https://github.com/aozdaryal/BDI475-Website-Project explain anything i have to do clearly and step-by-step once i should do it"
- **Agent produced:** `scripts/build_summary.py`, which writes `data/site_summary.json` from the CSV. For all campuses, each campus and each city, that file holds medians, price per square foot, days on market, the 12-month change, distance bands, quarterly prices, price ranges and sales by month. It also made the site itself (`index.html`, `assets/style.css`, `assets/app.js`, with Chart.js saved in `assets/vendor/`), filled in the README, added notes on the site to `AGENTS.md`, and opened a pull request.
- **Checked or changed:** The agent recomputed every market's sales count, median price, price per square foot, days on market and 12-month change a second way, with SQL on `data/college_town_home_sales.sqlite`, and all 30 matched. Its medians match the course's example too: Davis at $889,000 and Pittsboro at $876,985.50, which the site rounds to $876,986.
- **Where the agent got it wrong:** On its first screenshot of the page, the price histogram's axis labeled the $1,250,000 bar as "$1.3M", because the label rounded to one decimal place. That misstates the price range, so the label now reads "$1.25M". The same review caught two smaller problems: the median price ran into the edge of its box, and cities with no excluded sales showed "0 more fall outside the price rule".

## 2026-11-19: Publishing Part 1

- **Checked or changed:** I merged pull request #1 into `main`, which published the market explorer, and submitted Part 1.

## 2026-12-14: Reading the Part 2 brief and planning

- **Asked:** [attached the Part 2 instructions PDF] "I've uploaded this new part 2 pdf into my BDI475 folder as well as here in chat. This is all that remains for my BDI475 final project. Do the same as the original prompt I sent you."
- **Agent produced:** It read all 23 pages of the instructions, which were screenshots with no text layer, so it rendered each page as an image. It then broke down the 140-point rubric and the Q1–Q10 questions, laid out a plan, and asked me four questions.
- **Checked or changed:** I made the four decisions:
  - keep building on this repository, since Part 1 has been graded
  - use one long report page rather than a tabbed dashboard
  - have the agent push each round straight to `main` as its own commit
  - in P2, say that I prefer working with the agent

## 2026-12-14: Round 1, the first working version

- **Agent produced:** `scripts/build_site_data.py`, `data/site_rows.json` and `data/site_answers.json`, and a rebuilt site. The site has the Q1–Q10 sections, the explore filters with key numbers, the map, the distance slider kept in sync with number inputs, the garage, basement and fireplace filter, filters saved in the URL, the comparison, the sortable table, light and dark modes, Insights, and Data & methods.
- **Checked or changed:** The agent recomputed Q1–Q6 with SQL on the SQLite file, and all match. It tested Q7–Q10 in the browser at 138 settings against a separate pandas calculation, with no mismatches. Its first test reported every table cell as empty because the tables sit inside closed "Show the numbers" panels; that was a flaw in the test, not the site.
- **Where the agent got it wrong:**
  - Its first draft of P1 said "most" homes sold without a list date looked like builder sales, when its own figure was 16%. The sentence now says new construction is about 2.5 times as common among them.
  - The Q2 answer said "143 other sales of $1 million or more", which counted the $81.5 million sale itself; it now says 142.

## 2026-12-14: Design rounds 1 to 3

- **Agent produced:**
  - **Round 1:** fonts (Inter and Source Serif 4), the color palette, answer callouts and spacing.
  - **Round 2:** styled controls, $ formatting in price boxes, sort icons, and hover and focus states; chart titles and axis titles on every chart; a corrected Q2 legend.
  - **Round 3:** the phone layout, dark mode for the map controls, the active section in the navigation bar, and the empty-results states.
- **Where the agent got it wrong:**
  - The Round 1 site got stuck on "Loading" whenever a shared link already had a campus area or city chosen. The agent caught it in Round 3 by opening 11 saved links, including broken ones, and fixed it.
  - Two of its five publishes failed because GitHub's publish step looked for the uploaded files half a second too early. The agent added a 15-second pause to the workflow.

## 2026-12-14: Fixing the map

- **Asked:** "For the "Where the sales are" map with the city circles, the map itself isn't showing but the dots are, and it says "API KEY REQUIRED at a carto.com link". Is there any way we can get a still image of a map to replace it with the api you're trying to use?"
- **Agent produced:** The map now draws state outlines from the US Census Bureau's cartographic boundary files (through the us-atlas package), stored in the repository by `scripts/build_us_map.py`. It needs no tile service or API key, follows the light and dark themes, keeps the clickable city circles, and shows city names when zoomed in.
- **Where the agent got it wrong:** It built the map on CARTO's tile service, which now requires an API key. Its own test browser could not reach any tile server, so it never saw the map fail. I caught it by checking the live site. P2 now uses this as its example.

## 2026-12-14: Fixing scrolling

- **Asked:** "I'm having slight trouble scrolling smoothly towards the bottom of the page. I'm not 100% sure where that's coming from, since my mouse scroll wheel is slightly broken and the smoothness mostly comes back when I use the trackpad, though there is a little bit of a glitch. Could this be caused somehow not by my mouse? Check for that first, then I'll go ahead and submit"
- **Agent produced:** A test that scrolled the whole page with the mouse wheel and recorded every scroll the page made on its own. The cause was the site, not the mouse. To keep the highlighted section link visible, the code called `scrollIntoView` on the sticky section bar, and because the page reserves 64 px at the top for that bar, 732 of 733 calls pulled the page back up about 64 px. The bar now only slides sideways, and only when the highlighted link is off-screen.
- **Where the agent got it wrong:** The bug came in with design round 3, and the agent's screenshot tests never scrolled the page the way a person does. I noticed it while using the site. After the fix, the test reaches the bottom in exactly the expected number of scroll steps on a laptop and on a phone, with no slow frames.

## 2026-12-14: Pushing back on the scrolling fix

- **Asked:** "The scroll issue is still happening around the "Insights" and "Data & methods" area, you're sure it's fixed? Also, this is another thing you can add into the section where I made changes and didn't just blindly accept what you did"
- **Agent produced:**
  - It confirmed the live site serves the fixed code.
  - It rescrolled Insights and Data & methods in its own browser at five setups, including 125% and 150% Windows scaling and small trackpad-like steps.
  - It reran the test on the live site in the browser pane of the Claude app on my Windows laptop (1024 px at 125%). It found no backward jumps, no scrolling started by the page, and no layout shifts.
  - It found one remaining source of jitter in that area: the Insights chart, like Q2, showed a large tooltip whenever the cursor was anywhere over it, so the tooltip popped up while the chart slid past under a still cursor. Tooltips now appear only when pointing at a bar or dot.
- **Checked or changed:** I did not accept "fixed" on the agent's word and had it test on my own computer. P2 now names this and the map as the two mistakes I caught on the live site.
