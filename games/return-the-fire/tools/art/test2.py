from test1 import *; from props import *; import sys
r=render
A=dict(
 big=lambda:[r(house(),96,100,oy=92),r(house(1,'roof2'),96,100,oy=92),r(coop(),120,120,oy=112),r(coop(1),120,120,oy=112),r(mill(),70,110,oy=100)]+[r(blades(a),90,90,oy=45) for a in (0,22)],
 mid=lambda:[r(tree(k),48,62,oy=54) for k in range(3)]+[r(poplar(),30,66,oy=60),r(dead(),40,50,oy=44),r(well(),36,48,oy=40),r(cart(),58,34,oy=26),r(laundry(),56,34,oy=30),r(hay(),38,36,oy=28),r(hay(0),30,26,oy=20),r(gate(),44,28,oy=24),r(stove(),32,34,oy=26),r(table(),34,26,oy=20)],
 sml=lambda:[r(bush(0),30,22,oy=17),r(bush(1),30,22,oy=17),r(fence(),18,18,oy=14),r(fence(0,0,1),18,34,oy=30),r(sign(),22,22,oy=18),r(rock(),16,12,oy=9),r(rock(1),26,18,oy=12),r(crate(),20,22,oy=16),r(barrel(),20,22,oy=17),r(sacks(),28,24,oy=18),r(altar(),34,34,oy=24),r(camp(),28,20,oy=13),r(hatch(),30,24,oy=14),r(hatch(1),30,24,oy=14),r(nest(),38,28,oy=16),r(stump(),18,18,oy=12),r(lamp(),24,30,oy=26),r(lamp(1),24,30,oy=26),r(cloche(),14,14,oy=11)])
for k in sys.argv[1:]: sheet(A[k](),f'/tmp/art/{k}.png',3)
