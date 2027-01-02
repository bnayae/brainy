"""The paintings of this folder"""
from PIL import Image
def pic(name): return Image.open(f'{name}.avif').convert('RGB')
