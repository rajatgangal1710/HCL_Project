# Sales Performance Dashboard (Retail & E-Commerce)

A complete, deployable **React + Vite + Tailwind CSS** web application for **Project #1: Sales Performance Dashboard** (`ABES_2ndYearBTechDataAnalystProjectList.xlsx`).

## Folder Structure

```text
sales-performance-dashboard/
├── index.html                  # HTML entry point
├── package.json                # Dependencies & build scripts
├── vite.config.js              # Vite configuration
├── tailwind.config.js          # Tailwind CSS configuration
├── postcss.config.js           # PostCSS configuration
├── vercel.json                 # Vercel SPA deployment config
├── netlify.toml                # Netlify SPA deployment config
├── README.md                   # Project & deployment guide
├── data/
│   └── raw_retail_sales.csv    # Sample retail dataset with QA edge cases
├── scripts/
│   └── sales_data_cleaning.py  # Standalone Python pandas ETL script
├── sql/
│   ├── 01_star_schema_ddl.sql  # Oracle Star-Schema DDL
│   └── 02_analytical_queries.sql # Oracle GROUP BY & Window Function queries
└── src/
    ├── main.jsx                # React DOM mount
    ├── index.css               # Tailwind CSS directives
    ├── App.jsx                 # Complete BI Dashboard, ETL & SQL Workbench
    ├── data/
    │   └── rawSalesData.js     # Embedded retail dataset
    └── utils/
        ├── etlPipeline.js      # Automated cleaning & audit log engine
        └── projectArtifacts.js # SQL, Python & documentation templates
```

## Run Locally

```bash
npm install
npm run dev
```

## Deploy to Vercel / Netlify / Render

1. Extract this ZIP folder and push it to a GitHub repository (or drag-and-drop the folder into Netlify Drop).
2. Set the build settings (auto-detected via `package.json`):
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Deploy!
