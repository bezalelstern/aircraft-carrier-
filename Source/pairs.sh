set -e
while read i name top h;do
 f=high76944$i.jpg;test -f $f || f=76944$i.jpg
 for t in real model;do
 if [ $t = real ];then src=$f;label="01   /   US NAVY     +     DVIDS  76944$i     /     JACKSON ADKINS";else src=/tmp/m$i.png;label="02   /   BLENDER     +     A05     /     APPROXIMATE CAMERA MATCH";fi
 convert "$src" -resize 1600 -crop 1600x${h}+0+${top} +repage /tmp/p$t.png
 convert -size 1600x68 xc:'#0f2334' -font DejaVu-Sans-Bold -pointsize 23 -fill '#82ddd6' -gravity West -annotate +30+0 "$name" -gravity East -fill white -annotate +30+0 "$label" /tmp/p$t.png -append /tmp/a$t.png
 done
 convert /tmp/areal.png /tmp/amodel.png -append -quality 93 /mnt/data/Ford-$name.jpg
done <<EOF
12 Starboard 185 610
13 Quarter 125 825
16 Bow 0 1210
18 Stern 18 1130
21 Deck 300 500
EOF
