import json
import os
from functools import lru_cache

from sqlalchemy import create_engine, text


@lru_cache(maxsize=1)
def _engine():
    url = os.getenv("DATABASE_URL")
    if not url:
        return None
    return create_engine(url, pool_pre_ping=True)


def store_prediction(inputs: dict, prediction: dict) -> int | None:
    engine = _engine()
    if engine is None:
        return None
    statement = text(
        """
        INSERT INTO prediction_history (input_data, prediction_data)
        VALUES (CAST(:input_data AS jsonb), CAST(:prediction_data AS jsonb))
        RETURNING id
        """
    )
    with engine.begin() as connection:
        result = connection.execute(statement, {
            "input_data": json.dumps(inputs),
            "prediction_data": json.dumps(prediction),
        })
        return int(result.scalar_one())
