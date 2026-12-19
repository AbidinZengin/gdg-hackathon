FROM python:3.12-slim

WORKDIR /app

COPY agent/requirements.txt ./agent/requirements.txt
RUN pip install --no-cache-dir -r ./agent/requirements.txt

COPY agent ./agent

EXPOSE 8001

CMD ["uvicorn", "agent.server:app", "--host", "0.0.0.0", "--port", "8001"]
