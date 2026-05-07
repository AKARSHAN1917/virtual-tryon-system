FROM python:3.12-slim

WORKDIR /app

# System dependencies for OpenCV, OpenGL, detectron2
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ \
    libgl1-mesa-glx libglib2.0-0 \
    libxcb-xinerama0 libxcb-icccm4 libxcb-image0 libxcb-keysyms1 \
    libxcb-randr0 libxcb-shape0 libxcb-sync1 libxcb-xfixes0 libxcb-xkb1 \
    libegl1-mesa libgles2-mesa \
    curl git \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy app code
COPY app/ ./app/

# Models directory will be mounted as a volume
RUN mkdir -p models/rtv

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
