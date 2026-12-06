FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN --mount=type=secret,id=pip_ca if [ -f /run/secrets/pip_ca ]; then export PIP_CERT=/run/secrets/pip_ca; fi && pip install --no-cache-dir -r requirements.txt
COPY --chown=10001:10001 deployment/ deployment/
COPY --chown=10001:10001 data/ data/
COPY --chown=10001:10001 assets/ assets/
RUN useradd --system --uid 10001 cem
USER cem
ENV PORT=10000
EXPOSE 10000
CMD ["python", "deployment/server.py"]
