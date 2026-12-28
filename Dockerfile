# ⚽ Football Matchmaker - תמונת Docker (לאירוח בפלטפורמות כמו Fly.io / Render-Docker)
FROM python:3.12-slim

WORKDIR /app
COPY . /app

# תיקיית נתונים קבועה (חברו אליה Volume בפלטפורמת האירוח כדי לשמר נתונים)
ENV DATA_DIR=/data
ENV PORT=8000
RUN mkdir -p /data

EXPOSE 8000
CMD ["python", "server.py"]
