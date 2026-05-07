#!/bin/bash
set -e

echo "=== Installing Miniconda ==="
mkdir -p ~/miniconda3
wget https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh -O ~/miniconda3/miniconda.sh
bash ~/miniconda3/miniconda.sh -b -u -p ~/miniconda3
rm -rf ~/miniconda3/miniconda.sh

echo "=== Initializing Conda ==="
~/miniconda3/bin/conda init bash
source ~/miniconda3/etc/profile.d/conda.sh

echo "=== Creating viton environment ==="
~/miniconda3/bin/conda create -n viton python=3.10 -y

echo "=== Installing PyTorch ==="
~/miniconda3/bin/conda run -n viton pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu118

echo "=== Setting up StableVITON ==="
mkdir -p /home/spartan/virtual-tryon-system/backend/models
cd /home/spartan/virtual-tryon-system/backend/models

if [ ! -d "StableVITON" ]; then
    git clone https://github.com/rlawjdghek/StableVITON.git
fi

cd StableVITON
~/miniconda3/bin/conda run -n viton pip install -r requirements.txt
~/miniconda3/bin/conda run -n viton pip install diffusers transformers accelerate opencv-python

echo "=========================================================="
echo "=== Setup Complete! ==="
echo "Please run this command to activate conda in your current terminal:"
echo "source ~/.bashrc && conda activate viton"
echo "=========================================================="
