#!/bin/sh
# The stands as they were painted, out of the paintings in this folder: make.sh ../../assets/town/times
set -e
python3 layers.py                       # the green van: its layers, and the shape that all of them share
python3 layers.py berries van-red
[ -e van-blue.avif ] && python3 layers.py fruit van-blue
python3 things.py                       # all that moves, in one picture
python3 posemap.py                      # where the joints of the monkey are
python3 cutmap.py
python3 ground.py                       # the light on the stones
python3 pack.py "$1"
