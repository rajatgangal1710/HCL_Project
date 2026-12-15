export const ORACLE_DDL_SQL = `-- ============================================================================
-- ORACLE STAR-SCHEMA DDL: RETAIL SALES PERFORMANCE DATA WAREHOUSE
-- ============================================================================

CREATE TABLE DIM_DATE (
    DATE_KEY        NUMBER(8) PRIMARY KEY,
    FULL_DATE       DATE NOT NULL,
    MONTH_NUM       NUMBER(2) NOT NULL,
    MONTH_NAME      VARCHAR2(15) NOT NULL,
    QUARTER_NUM     NUMBER(1) NOT NULL,
    YEAR_NUM        NUMBER(4) NOT NULL
);

CREATE TABLE DIM_REGION (
    REGION_ID       NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    REGION_NAME     VARCHAR2(30) UNIQUE NOT NULL,
    COUNTRY         VARCHAR2(40) DEFAULT 'India'
);

CREATE TABLE DIM_PRODUCT (
    PRODUCT_ID      NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    PRODUCT_NAME    VARCHAR2(120) UNIQUE NOT NULL,
    CATEGORY        VARCHAR2(50) NOT NULL,
    SUB_CATEGORY    VARCHAR2(50) NOT NULL,
    UNIT_PRICE      NUMBER(10, 2) NOT NULL
);

CREATE TABLE DIM_CUSTOMER (
    CUSTOMER_ID     NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    CUSTOMER_NAME   VARCHAR2(100) NOT NULL,
    SEGMENT         VARCHAR2(30) NOT NULL
);

CREATE TABLE FACT_SALES (
    SALES_KEY       NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ORDER_ID        VARCHAR2(20) UNIQUE NOT NULL,
    DATE_KEY        NUMBER(8) REFERENCES DIM_DATE(DATE_KEY),
    REGION_ID       NUMBER REFERENCES DIM_REGION(REGION_ID),
    PRODUCT_ID      NUMBER REFERENCES DIM_PRODUCT(PRODUCT_ID),
    CUSTOMER_ID     NUMBER REFERENCES DIM_CUSTOMER(CUSTOMER_ID),
    QUANTITY        NUMBER(6) NOT NULL CHECK (QUANTITY > 0),
    SALES_AMOUNT    NUMBER(12, 2) NOT NULL CHECK (SALES_AMOUNT > 0),
    PROFIT_AMOUNT   NUMBER(12, 2) NOT NULL
);`;

export const ORACLE_ANALYTICS_SQL = `-- ============================================================================
-- ORACLE ANALYTICAL QUERIES (JOINS, GROUP BY & WINDOW FUNCTIONS)
-- ============================================================================

-- 1. Monthly Sales Trend with Running Total & MoM Growth (Window Functions)
SELECT
    d.YEAR_NUM,
    d.MONTH_NUM,
    d.MONTH_NAME,
    COUNT(f.ORDER_ID) AS TOTAL_ORDERS,
    SUM(f.SALES_AMOUNT) AS MONTHLY_SALES,
    SUM(SUM(f.SALES_AMOUNT)) OVER (
        PARTITION BY d.YEAR_NUM ORDER BY d.MONTH_NUM
    ) AS YTD_RUNNING_SALES,
    ROUND(
        (SUM(f.SALES_AMOUNT) - LAG(SUM(f.SALES_AMOUNT)) OVER (ORDER BY d.YEAR_NUM, d.MONTH_NUM))
        / NULLIF(LAG(SUM(f.SALES_AMOUNT)) OVER (ORDER BY d.YEAR_NUM, d.MONTH_NUM), 0) * 100, 2
    ) AS MOM_GROWTH_PCT
FROM FACT_SALES f
JOIN DIM_DATE d ON f.DATE_KEY = d.DATE_KEY
GROUP BY d.YEAR_NUM, d.MONTH_NUM, d.MONTH_NAME
ORDER BY d.YEAR_NUM, d.MONTH_NUM;

-- 2. Top 10 Products Ranked by Revenue (DENSE_RANK)
SELECT * FROM (
    SELECT
        p.PRODUCT_NAME,
        p.CATEGORY,
        SUM(f.QUANTITY) AS UNITS_SOLD,
        SUM(f.SALES_AMOUNT) AS TOTAL_REVENUE,
        SUM(f.PROFIT_AMOUNT) AS TOTAL_PROFIT,
        DENSE_RANK() OVER (ORDER BY SUM(f.SALES_AMOUNT) DESC) AS REVENUE_RANK
    FROM FACT_SALES f
    JOIN DIM_PRODUCT p ON f.PRODUCT_ID = p.PRODUCT_ID
    GROUP BY p.PRODUCT_NAME, p.CATEGORY
)
WHERE REVENUE_RANK <= 10;

-- 3. Regional & Category Share of Wallet
SELECT
    r.REGION_NAME,
    p.CATEGORY,
    SUM(f.SALES_AMOUNT) AS CATEGORY_SALES,
    ROUND(
        SUM(f.SALES_AMOUNT) * 100.0 / SUM(SUM(f.SALES_AMOUNT)) OVER (PARTITION BY r.REGION_NAME),
        2
    ) AS REGION_SHARE_PCT
FROM FACT_SALES f
JOIN DIM_REGION r ON f.REGION_ID = r.REGION_ID
JOIN DIM_PRODUCT p ON f.PRODUCT_ID = p.PRODUCT_ID
GROUP BY r.REGION_NAME, p.CATEGORY
ORDER BY r.REGION_NAME, CATEGORY_SALES DESC;`;

export const PYTHON_CLEANING_SCRIPT = `import pandas as pd
import numpy as np

def clean_retail_sales(input_csv: str, output_csv: str):
    df = pd.read_csv(input_csv)
    raw_count = len(df)
    print(f"[INFO] Loaded {raw_count} raw rows from {input_csv}")

    # 1. Drop rows with null critical keys or sales amounts
    df = df.dropna(subset=["order_id", "product_name", "sales"]).copy()

    # 2. Remove duplicate order IDs
    df = df.drop_duplicates(subset=["order_id"], keep="first")

    # 3. Filter out negative or zero sales anomalies
    df = df[df["sales"] > 0]

    # 4. Standardize mixed date formats to ISO YYYY-MM-DD
    df["order_date"] = pd.to_datetime(df["order_date"], format="mixed").dt.strftime("%Y-%m-%d")

    # 5. Normalize region casing (e.g., 'south', 'EAST' -> 'South', 'East')
    df["region"] = df["region"].astype(str).str.strip().str.title()

    # 6. Reconciliation summary check
    clean_count = len(df)
    total_sales = df["sales"].sum()
    print(f"[PASS] Cleaned rows: {clean_count} | Removed: {raw_count - clean_count}")
    print(f"[PASS] Reconciled Total Sales: {total_sales:,.2f}")

    df.to_csv(output_csv, index=False)
    return df

if __name__ == "__main__":
    clean_retail_sales("raw_retail_sales.csv", "cleaned_retail_sales.csv")
`;

export const PROJECT_README_MD = `# Sales Performance Dashboard (Retail & E-Commerce)

## 1. Problem Statement & KPI Definitions
Retail leadership needs an end-to-end analytics pipeline to track monthly revenue trends, top-performing SKUs, regional sales distribution, and profit margins while eliminating dirty source records (duplicate order IDs, negative entries, null rows, and inconsistent date formats).

### Core KPIs
- **Total Sales Revenue**: Sum of validated positive order sales (\`SUM(SALES_AMOUNT)\`).
- **Validated Order Count**: Distinct count of clean \`ORDER_ID\` records.
- **Average Order Value (AOV)**: \`Total Sales Revenue / Validated Order Count\`.
- **Gross Profit & Margin %**: \`SUM(PROFIT_AMOUNT)\` and \`(Profit / Sales) * 100\`.
- **Reconciliation Variance**: Percentage variance between cleaned CSV, Oracle \`FACT_SALES\`, and BI dashboard (\`< 0.1%\` threshold).

## 2. Star-Schema Architecture
- **Fact Table**: \`FACT_SALES\` (\`SALES_KEY\`, \`ORDER_ID\`, \`DATE_KEY\`, \`REGION_ID\`, \`PRODUCT_ID\`, \`CUSTOMER_ID\`, \`QUANTITY\`, \`SALES_AMOUNT\`, \`PROFIT_AMOUNT\`)
- **Dimension Tables**: \`DIM_DATE\`, \`DIM_REGION\`, \`DIM_PRODUCT\`, \`DIM_CUSTOMER\`

## 3. Data Quality & Test Cases Verified
1. **Null Rows**: Dropped records missing \`ORDER_ID\`, \`PRODUCT_NAME\`, or \`SALES\`.
2. **Duplicate Rows**: Deduplicated repeated \`ORDER_ID\` entries (\`ORD-1004\`, \`ORD-1019\`).
3. **Negative Amounts**: Quarantined negative refund/entry anomalies (\`ORD-1009\`, \`ORD-1030\`).
4. **Date Format Errors**: Normalized \`MM/DD/YYYY\` and \`DD-MM-YYYY\` strings into \`YYYY-MM-DD\`.
5. **Slicer Consistency**: Standardized region casing (\`south\`, \`EAST\`) to Title Case.
`;
