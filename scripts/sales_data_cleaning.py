import pandas as pd

def clean_retail_sales(input_csv: str, output_csv: str):
    df = pd.read_csv(input_csv)
    raw_count = len(df)
    df = df.dropna(subset=["order_id", "product_name", "sales"]).copy()
    df = df.drop_duplicates(subset=["order_id"], keep="first")
    df = df[df["sales"] > 0]
    df["order_date"] = pd.to_datetime(df["order_date"], format="mixed").dt.strftime("%Y-%m-%d")
    df["region"] = df["region"].astype(str).str.strip().str.title()
    print(f"Cleaned rows: {len(df)} / {raw_count} | Total Sales: {df['sales'].sum():,.2f}")
    df.to_csv(output_csv, index=False)
    return df

if __name__ == "__main__":
    clean_retail_sales("../data/raw_retail_sales.csv", "../data/cleaned_retail_sales.csv")
