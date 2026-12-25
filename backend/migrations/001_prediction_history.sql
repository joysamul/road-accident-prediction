CREATE TABLE prediction_history (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    input_data JSONB NOT NULL,
    prediction_data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX prediction_history_created_at_idx ON prediction_history (created_at DESC);
