# slopes.sh : the slopes in snow and after it, whole, and their middle twice as large for a phone held upright
cd /home/user/work/lab; . ../v/bin/activate; export VIG=.4 ROCKS=1
one() { (python valley.py $1 wide $2 $3; python post2.py $1 wide $2 1.0 .12 .55) 2>&1 | grep -v "^$" | tail -3; }
one bare 2 20 & one snow 2 20 & wait
export CROP=.30,.02,.72,.58 TAG=-core; one bare 4 12 & one snow 4 12 & wait
