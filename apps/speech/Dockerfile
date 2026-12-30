FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl && rm -rf /var/lib/apt/lists/*
COPY requirements.txt /app/
RUN pip install --no-cache-dir -r /app/requirements.txt
# The model is part of the image, always the same version. Credit: see README.md.
RUN mkdir /model && cd /model \
 && curl -fsSL --retry 3 -O https://huggingface.co/OpenVoiceOS-Model-Exports/w2v-bert-2.0-kinyarwanda-onnx/resolve/b024f5c30aac9f6f01baaec507a81d12788f0349/model.int8.onnx \
 && curl -fsSL --retry 3 -O https://huggingface.co/OpenVoiceOS-Model-Exports/w2v-bert-2.0-kinyarwanda-onnx/resolve/b024f5c30aac9f6f01baaec507a81d12788f0349/vocab.txt \
 && curl -fsSL --retry 3 -O https://huggingface.co/badrex/w2v-bert-2.0-kinyarwanda-asr/resolve/fca35cff2c827d02f2e87c29a15abd358cd69f25/preprocessor_config.json \
 && echo "7baefca3e217d492d532f20b8d3417f3366eebc4b2a4577c620b11fe3ef3d9ae  model.int8.onnx" | sha256sum -c - \
 && echo "4aec739b974e9a34fbe123f117455eb073c6076415a848959363f285189f94d2  vocab.txt" | sha256sum -c -
COPY server.py /app/
USER nobody
ENV HF_HUB_OFFLINE=1 PYTHONDONTWRITEBYTECODE=1 HOME=/tmp
CMD ["python", "/app/server.py"]
