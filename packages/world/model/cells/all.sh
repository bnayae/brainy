#!/bin/bash
# Makes everything of the city of cells again, two at a time: model/cells/all.sh PYTHON DRAWINGS [which...]. About a minute.
cd "$(dirname "$0")" && P=$1 D=$2 O=../../assets/cells && shift 2
one() { case $1 in sky) $P sky.py "$D" $O ;; faces) $P faces.py $O ;; *) $P "$1.py" $O 2>&1 | tail -1 ;; esac; [ "$1" = street ] && node thin.mjs $O/street.bin 0.3; true; }
export -f one; export P D O
printf '%s\n' "${@:-boss street patrol heart sky faces}" | tr ' ' '\n' | xargs -P 2 -I{} bash -c 'one {}'
