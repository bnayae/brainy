# v1.sh PART K SPP
cd /home/user/work/lab; . ../v/bin/activate; python valley.py $1 wide $2 $3 2>&1 | grep -v "^$" | tail -4; python post2.py $1 wide $2 ${4:-1.0} ${5:-.12} ${6:-.55} 2>&1 | tail -3
