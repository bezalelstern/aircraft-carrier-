exec(open('review.py').read().split('f.write_text')[0])
s=f.read_text()
static=''
for j,(k,t) in enumerate(zip(['bulb','bow','stern','quarter','edge'],['קימורי החרטום התת־ימי','פתחים בחזית החרטום','מפלסים ותמיכות בירכתיים','דפנות הבליטות האחוריות','קורות ומגרעות מתחת לסיפון']),1):
 static+=f'<article><small>CVN 78　 /　 0{j}　 /　 BLENDER</small><h2>{t}</h2>לפני<img src="{images[str(j-1)+"-"+k]}">אחרי<img src="{images[str(j)+"-"+k]}"></article>'
s=s.replace('</style>','''main{display:none}article{margin:24px 0}article img{margin:6px 0 13px}section{touch-action:pan-y;cursor:ew-resize;user-select:none}section img{pointer-events:none}#mark:after{content:'↔';position:absolute;top:44%;left:-15px;background:#ff803d;color:#102336;border-radius:50%;width:30px;text-align:center}input{height:32px}body{padding:10px 3vw} @page{size:175mm 235mm;margin:8mm} @media print{body{background:white;color:#132b41;margin:0;padding:0}body>small,h1,main,footer{display:none!important}article{margin:0;break-after:page}article:last-child{break-after:auto}article small{color:#176577}h2{margin:5px 0}}</style>''').replace('<nav','<main><nav').replace('<footer>','</main><div id="pairs">'+static+'</div><footer>').replace('show()</script>','''show()
const frame=document.querySelector('section');
function drag(e){const r=frame.getBoundingClientRect();$('slide').value=Math.max(0,Math.min(100,100*(e.clientX-r.left)/r.width));move()}
frame.onpointerdown=e=>{frame.setPointerCapture(e.pointerId);drag(e)}
frame.onpointermove=e=>{if(frame.hasPointerCapture(e.pointerId))drag(e)}
document.querySelector('main').style.display='block'
</script>''')
Path('/mnt/data/Ford-Compare-v2.html').write_text(s)
