import unittest
from unittest.mock import patch

import pandas as pd

from backend.routes.analytics import analytics


class AnalyticsTests(unittest.TestCase):
    def test_year_change_compares_matching_partial_year_periods(self) -> None:
        dates = (
            ["2024-01-01"] * 2
            + ["2024-03-31"] * 2
            + ["2024-04-01"] * 10
            + ["2025-01-01", "2025-03-31"]
        )
        records = []
        for date in dates:
            parsed_date = pd.Timestamp(date)
            records.append({
                "state": "Tamil Nadu",
                "city": "Chennai",
                "year": str(parsed_date.year),
                "date": parsed_date,
                "road_type": "urban",
                "accident_severity": "minor",
                "cause": "weather",
                "vehicles_involved": 1,
                "casualties": 1,
                "weather": "clear",
            })

        with patch("backend.routes.analytics.get_dataset", return_value=pd.DataFrame(records)):
            result = analytics(year="2025")

        self.assertEqual(result["summary"]["year_change_percent"], -50.0)
        self.assertEqual(result["summary"]["year_change_period"], "Same period through Mar 31")


if __name__ == "__main__":
    unittest.main()
