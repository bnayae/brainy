#!/bin/bash
cd /home/user/work/body3; P=/home/user/work/b/v/bin/python; $P $1.py $2 $3 $4 $5 2>&1 | grep -A12 "Traceback\|Error" | grep -v CUEW; $P post.py $3 ${@:6} 2>&1 | grep -A5 Traceback
