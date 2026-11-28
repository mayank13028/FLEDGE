FROM python:3.12-slim
WORKDIR /service
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home app
COPY app ./app
COPY prompts ./prompts
USER app
EXPOSE 8090
CMD ["python","-m","app.main"]
