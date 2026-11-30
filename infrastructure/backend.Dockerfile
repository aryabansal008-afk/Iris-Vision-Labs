FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
RUN pip install --no-cache-dir uv
COPY backend/pyproject.toml backend/uv.lock* ./
RUN uv sync --no-dev --no-install-project
COPY backend/ ./
RUN mkdir -p /app/data/insights
COPY data/insights/seed_v1.json /app/data/insights/seed_v1.json
ENV PATH="/app/.venv/bin:$PATH" PYTHONPATH=/app
EXPOSE 8000
CMD ["uvicorn", "iris_api.main:app", "--no-access-log", "--host", "0.0.0.0", "--port", "8000"]
