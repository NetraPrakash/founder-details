# Who builds a unicorn?

An interactive look at the 118 US companies that reached a $1 billion valuation between January 2025 and March 2026, and the founders and industries behind them.

**[View the live site]((https://netraprakash.github.io/founder-details/))**

![Screenshot of the site](<img width="1454" height="631" alt="industry   geography" src="https://github.com/user-attachments/assets/4dab2ad4-1724-40fc-8b38-6f2d59987686" />
<img width="1453" height="799" alt="founders" src="https://github.com/user-attachments/assets/71a1268e-14df-4e12-adaa-b04fbdfc7041" />
<img width="1463" height="799" alt="main page" src="https://github.com/user-attachments/assets/deb670aa-f8f0-4d9d-b957-4663e0e7a82c" />
)

## What's inside

- **The Founder:** every founder is a dot. Pick an education level, age group, and background to see how many founders fit those criteria.
- **Industry and Geography:** a map of the United States with one dot per company, colored by industry. Click on an industry to isolate it.
- **Key Findings:** four key findings about the data, each with its own interactive chart.

## What the data shows

The typical unicorn founder in this dataset is a 30-something with a postgraduate degree and industry experience. In the dataset, 65% of founders with a known age started in their 30s, and 55% of those with a known education level hold a postgraduate degree.

## About the data

- **Source:** DESCRIBE WHERE YOU GOT THE LIST OF COMPANIES AND HOW YOU COLLECTED FOUNDER DETAILS.
- **Coverage:** 118 companies and 283 founders. Companies became unicorns between January 2025 and March 2026.
- **Columns:** company name, unicorn date, industry, state, founders, highest education level, approximate age at founding, and previous experience.
- **Limits:**
  - Age is approximate and is grouped by decade.
  - Some founders have an unknown education level (10) or age (3). They stay in the dot charts and are left out of the percentages for that trait.
  - Companies are placed by state, not city. Dots on the map are arranged inside each state and don't show exact locations.
  - Seven companies are listed as "International" and have no US state, so they appear beside the map instead of on it.
  - The categories for previous experience come from the dataset and reflect my own classification. DESCRIBE HOW YOU DECIDED THEM.

## Run it locally

The pages load `dataset.csv`, so open them through a local server instead of double-clicking the files:

```
python3 -m http.server
```

Then visit `http://localhost:8000`.

## Built with

HTML, CSS and JavaScript, with [D3](https://d3js.org) and [TopoJSON](https://github.com/topojson/topojson) for the map. No build step. Hosted on GitHub Pages.

## Files

- `index.html`, `founders.html`, `map.html`, `findings.html`: the four pages
- `script.js`, `map.js`, `findings.js`: the code for each page
- `style.css`: shared styles
- `dataset.csv`: the data

## Author

YOUR NAME, YOUR SCHOOL OR LINK.
