"""Builds the two data files the site reads.

data/site_rows.json     one entry per sale, only the columns the site filters on
data/site_answers.json  answers to Q1-Q6 and the numbers behind the P1 insight

Run from the repository root:  python scripts/build_site_data.py
"""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
ROWS_OUT = ROOT / "data" / "site_rows.json"
ANSWERS_OUT = ROOT / "data" / "site_answers.json"

PRICE_MIN = 10_000
PRICE_MAX = 5_000_000
SQFT_MIN = 300
TAX_SHARE_MAX = 0.10

SHORT = {
    "Purdue University": "Purdue",
    "The Pennsylvania State University": "Penn State",
    "The University of Iowa": "Iowa",
    "The University of North Carolina at Chapel Hill": "UNC Chapel Hill",
    "University of California, Davis": "UC Davis",
    "University of Florida": "Florida",
    "University of Georgia": "Georgia",
    "University of Illinois Urbana-Champaign": "Illinois",
    "University of Michigan": "Michigan",
    "University of Virginia": "Virginia",
    "University of Wisconsin-Madison": "Wisconsin",
}


def load():
    df = pd.read_csv(SOURCE, dtype={"zipcode": str, "county_fips": str, "parcel_number": str})
    df["place"] = df["city"] + ", " + df["state"]
    df["list_date"] = pd.to_datetime(df["list_date"])
    df["contract_date"] = pd.to_datetime(df["contract_date"])
    df["sale_date"] = pd.to_datetime(df["sale_date"])
    df["days_on_market"] = (df["contract_date"] - df["list_date"]).dt.days
    df["valid"] = df["sale_price"].between(PRICE_MIN, PRICE_MAX)
    return df


def ties(series, best):
    target = series.max() if best == "max" else series.min()
    return sorted(series[series == target].index.tolist())


def nullable(series, cast=int):
    return [None if pd.isna(x) else cast(x) for x in series]


def build_rows(df, places, campuses):
    place_index = {p: i for i, p in enumerate(places)}
    campus_index = {u: i for i, u in enumerate(campuses)}
    return {
        "c": [place_index[p] for p in df["place"]],
        "u": [campus_index[u] for u in df["university"]],
        "y": nullable(df["sale_date"].dt.year),
        "m": nullable(df["sale_date"].dt.month),
        "p": [int(x) for x in df["sale_price"]],
        "b": [int(x) for x in df["beds"]],
        "d": nullable(df["days_on_market"]),
        "mi": [round(float(x), 2) for x in df["miles_to_campus"]],
        "s": nullable(df["living_area_sqft"]),
        "g": nullable(df["has_garage"]),
        "bs": nullable(df["has_basement"]),
        "fp": nullable(df["has_fireplace"]),
    }


def q1(valid):
    med = valid.groupby("place")["sale_price"].median()
    sales = valid.groupby("place").size()
    rows = [{"city": p, "median": float(med[p]), "sales": int(sales[p])} for p in med.sort_values(ascending=False).index]
    return {"rows": rows, "answer": ties(med, "max")}


def q2(df):
    g = df.groupby("place")["sale_price"]
    t = pd.DataFrame({"mean": g.mean(), "median": g.median(), "sales": g.size(), "max": g.max(), "min": g.min()})
    t["gap"] = (t["mean"] - t["median"]) / t["median"]
    answer = ties(t["gap"], "max")
    top = answer[0]
    city = df[df["place"] == top]
    biggest = city.sort_values("sale_price", ascending=False).iloc[0]
    without = city.drop(biggest.name)["sale_price"]
    valid_city = city[city["valid"]]["sale_price"]
    rows = [{"city": p, "mean": float(r["mean"]), "median": float(r["median"]), "gap": float(r["gap"]),
             "sales": int(r["sales"]), "max": int(r["max"]), "min": int(r["min"])}
            for p, r in t.sort_values("gap", ascending=False).iterrows()]
    cause = {
        "city": top,
        "largest_sale": int(biggest["sale_price"]),
        "second_largest_sale": int(city["sale_price"].nlargest(2).iloc[1]),
        "sales": len(city),
        "sales_over_1m": int((city["sale_price"] >= 1_000_000).sum()),
        "mean_without_largest": float(without.mean()),
        "gap_without_largest": float((without.mean() - without.median()) / without.median()),
        "mean_valid": float(valid_city.mean()),
        "median_valid": float(valid_city.median()),
        "gap_valid": float((valid_city.mean() - valid_city.median()) / valid_city.median()),
    }
    return {"rows": rows, "answer": answer, "cause": cause}


def q3(df, valid):
    t = pd.DataFrame({"mean_all": df.groupby("place")["sale_price"].mean(),
                      "mean_valid": valid.groupby("place")["sale_price"].mean()})
    t["rank_all"] = t["mean_all"].rank(ascending=False, method="min").astype(int)
    t["rank_valid"] = t["mean_valid"].rank(ascending=False, method="min").astype(int)
    t["moved"] = t["rank_all"] - t["rank_valid"]
    rows = [{"city": p, "mean_all": float(r["mean_all"]), "mean_valid": float(r["mean_valid"]),
             "rank_all": int(r["rank_all"]), "rank_valid": int(r["rank_valid"]), "moved": int(r["moved"])}
            for p, r in t.sort_values("rank_all").iterrows()]
    return {"rows": rows, "changed": [r["city"] for r in rows if r["moved"] != 0]}


def q4(valid):
    v = valid[valid["sale_date"].dt.year.isin([2024, 2025])]
    med = v.groupby(["university", v["sale_date"].dt.year])["sale_price"].median().unstack()
    n = v.groupby(["university", v["sale_date"].dt.year]).size().unstack()
    med["change"] = med[2025] / med[2024] - 1
    rows = [{"campus": u, "median_2024": float(r[2024]), "median_2025": float(r[2025]), "change": float(r["change"]),
             "sales_2024": int(n.loc[u, 2024]), "sales_2025": int(n.loc[u, 2025])}
            for u, r in med.sort_values("change", ascending=False).iterrows()]
    return {"rows": rows, "answer": ties(med["change"], "max"),
            "decreases": [r["campus"] for r in rows if r["change"] < 0]}


def q5(valid):
    v = valid.dropna(subset=["days_on_market"])
    g = v.groupby("university")["days_on_market"]
    t = pd.DataFrame({"median": g.median(), "sales": g.size()})
    rows = [{"campus": u, "median": float(r["median"]), "sales": int(r["sales"])}
            for u, r in t.sort_values(["median"], ascending=False).iterrows()]
    return {"rows": rows, "slowest": ties(t["median"], "max"), "fastest": ties(t["median"], "min")}


def q6(valid):
    v = valid[(valid["tax_annual_amount"] > 0) & (valid["tax_annual_amount"] < TAX_SHARE_MAX * valid["sale_price"])]
    g = v.groupby("university")
    t = pd.DataFrame({"tax": g["tax_annual_amount"].sum(), "price": g["sale_price"].sum(), "sales": g.size()})
    t["rate"] = t["tax"] / t["price"]
    valid_with_tax = valid.dropna(subset=["tax_annual_amount"])
    rows = [{"campus": u, "tax": float(r["tax"]), "price": float(r["price"]), "rate": float(r["rate"]),
             "sales": int(r["sales"])} for u, r in t.sort_values("rate", ascending=False).iterrows()]
    return {"rows": rows, "highest": ties(t["rate"], "max"), "lowest": ties(t["rate"], "min"),
            "excluded": int(len(valid) - len(v)), "excluded_missing": int(len(valid) - len(valid_with_tax))}


def p1(valid):
    listed = valid.dropna(subset=["days_on_market"])
    by_campus = []
    for u, group in valid.groupby("university"):
        dom = group["days_on_market"]
        by_campus.append({
            "campus": u,
            "sales": len(group),
            "with_dates": int(dom.notna().sum()),
            "missing_share": float(dom.isna().mean()),
            "median_listed": float(dom.median()),
            "median_blank_as_zero": float(dom.fillna(0).median()),
        })
    no_list = valid[valid["list_date"].isna()]
    has_list = valid[valid["list_date"].notna()]
    year = valid["sale_date"].dt.year
    new_build = valid["year_built"] >= year - 1
    by_city = valid.groupby("place")["list_date"].apply(lambda s: float(s.isna().mean())).sort_values(ascending=False)
    return {
        "campuses": sorted(by_campus, key=lambda r: -r["missing_share"]),
        "overall_missing_share": float(valid["days_on_market"].isna().mean()),
        "no_list_date_share": float(valid["list_date"].isna().mean()),
        "median_listed": float(listed["days_on_market"].median()),
        "median_blank_as_zero": float(valid["days_on_market"].fillna(0).median()),
        "mean_listed": float(listed["days_on_market"].mean()),
        "over_a_year": int((listed["days_on_market"] > 365).sum()),
        "new_build_share_unlisted": float(new_build[no_list.index].mean()),
        "new_build_share_listed": float(new_build[has_list.index].mean()),
        "city_missing": [{"city": c, "share": s} for c, s in by_city.items()],
    }


def main():
    df = load()
    valid = df[df["valid"]]
    places = sorted(df["place"].unique())
    campuses = sorted(df["university"].unique())

    cities = []
    for p in places:
        rows = df[df["place"] == p]
        cities.append({
            "name": p,
            "campus": campuses.index(rows["university"].mode()[0]),
            "lat": round(float(rows["latitude"].median()), 5),
            "lon": round(float(rows["longitude"].median()), 5),
            "rows": len(rows),
        })

    rows_file = {
        "source": "data/college_town_home_sales.csv",
        "fields": {
            "c": "city index", "u": "campus index", "y": "sale year", "m": "sale month", "p": "sale price",
            "b": "beds", "d": "days on market (contract_date - list_date)", "mi": "miles to campus",
            "s": "living area sq ft", "g": "has garage", "bs": "has basement", "fp": "has fireplace",
        },
        "cities": cities,
        "campuses": [{"name": u, "short": SHORT[u]} for u in campuses],
        "rows": build_rows(df, places, campuses),
    }
    ROWS_OUT.write_text(json.dumps(rows_file, separators=(",", ":")))

    answers = {
        "rules": {"price_min": PRICE_MIN, "price_max": PRICE_MAX, "sqft_min": SQFT_MIN, "tax_share_max": TAX_SHARE_MAX},
        "counts": {
            "rows": len(df), "valid": len(valid), "below_min": int((df["sale_price"] < PRICE_MIN).sum()),
            "above_max": int((df["sale_price"] > PRICE_MAX).sum()), "max_price": int(df["sale_price"].max()),
            "no_sale_date": int(df["sale_date"].isna().sum()),
            "first_sale": df["sale_date"].min().strftime("%Y-%m-%d"), "last_sale": df["sale_date"].max().strftime("%Y-%m-%d"),
            "valid_with_dom": int(valid["days_on_market"].notna().sum()),
            "garage_blank": int(df["has_garage"].isna().sum()), "basement_blank": int(df["has_basement"].isna().sum()),
            "fireplace_blank": int(df["has_fireplace"].isna().sum()),
        },
        "q1": q1(valid), "q2": q2(df), "q3": q3(df, valid), "q4": q4(valid), "q5": q5(valid), "q6": q6(valid),
        "p1": p1(valid),
    }
    ANSWERS_OUT.write_text(json.dumps(answers, indent=1))
    print(f"Wrote {ROWS_OUT.relative_to(ROOT)} ({ROWS_OUT.stat().st_size / 1e6:.2f} MB) and {ANSWERS_OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
