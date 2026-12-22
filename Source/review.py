from pathlib import Path
import json,base64
f=Path('/mnt/data/Ford-Compare.html')
images={p.stem:'data:image/webp;base64,'+base64.b64encode(p.read_bytes()).decode() for p in Path('web').glob('*.webp')}
assert len(images)==48
images['photo']='data:image/jpeg;base64,'+base64.b64encode(Path('high7694421.jpg').read_bytes()).decode()
f.write_text('''<!doctype html><html lang="he" dir="rtl"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ford • A05</title>
<style>body{max-width:1100px;margin:3vw auto;padding:0 3vw;background:#102336;color:#e3ecf3;font:17px/1.55 Arial}h1{font-size:clamp(22px,4vw,42px);margin:4px 0}small,a{color:#85dbcd}button,select{font:inherit;border:1px solid #68879d;color:inherit;background:#19364c;padding:6px 12px;border-radius:6px;margin:3px}button.on{background:#9ae5d5;color:#123}section{margin:16px 0;position:relative;overflow:hidden;background:#ddd;direction:ltr}img{display:block;width:100%}#old,#pic,#mark{position:absolute;top:0;left:0}#pic{width:109.1%;left:-8.6%;top:-86.3%;height:264%}#mark{height:100%;border-left:2px solid #ff803d}input{width:100%;accent-color:#ffa669;direction:ltr}aside{display:flex;justify-content:space-between}footer{margin-top:18px;border-top:1px solid #446077;padding:13px 0;color:#abc3d3;font-size:15px}</style>
<small>CVN 78　 /　 BLENDER　 /　 A05</small><h1>גוף הספינה • חמישה סבבי דיוק</h1>
<nav id="nav"></nav><p id="details"></p><select id="angle"></select><button id="ref">השוואה לתצלום עילי</button>
<section><img id="now"><img id="old"><img id="pic" hidden style="display:none"><div id="mark"></div></section><aside><span id="right"></span><span id="left"></span></aside><input type="range" value="50" id="slide" aria-label="השוואה">
<footer>בכל סבב נשמרו שמונה מבטים קבועים. גררו את המחוון להשוואת הגאומטריה. במבט התצלום המחוון משנה את שקיפות התמונה. היישור בקירוב לפי קצות הסיפון, ללא תיקון עדשה או פרספקטיבה. צורת הגוף התת־ימי ומיקום הפרטים הם אומדנים חזותיים. <br><a href="https://www.dvidshub.net/image/7694421/transit">US Navy • Jackson Adkins • DVIDS 7694421 • 19.03.2023</a></footer>
<script>const im='''+json.dumps(images)+''';
const keys=['overall','bulb','bow','stern','quarter','edge','side','top'], names=['מבט כללי','חרטום תת־ימי','חזית','ירכתיים','דופן אחורית','מתחת לסיפון','פרופיל','מבט על'],desc=['מודל הבסיס מול הגרסה המשולבת. המידות במטרים והחומרים לא נוספו.','החלקת קימורי הגוף מתחת לקו המים תוך שמירה על חתך קו המים ועל עומק השדרית.','שלושה פתחים שקועים עם שוליים בולטים במשטח המשופע של החרטום.','הוספת מפלסי ביניים, תמיכות אלכסוניות ומסגרת תחתונה בירכתיים.','עיצוב דפנות הבליטות האחוריות, פתחים מעוגלים ותמיכות תחתונות.','מגרעות בדפנות המשופעות, חיזוקי שפה ותמיכות מתחת למעליות.'];
let j=5,photo=false;const $=x=>document.getElementById(x);
keys.forEach((k,i)=>$('angle').add(new Option(names[i],k)));
desc.forEach((t,i)=>{let b=document.createElement('button');b.textContent=i?i+' • '+names[i]:'בסיס מול סופי';b.onclick=()=>{j=i;photo=false;$('angle').value=keys[i];show()};$('nav').append(b)});
function show(){let k=$('angle').value,a=j?j-1:0,b=j||5; $('now').src=im[b+'-'+k];$('old').src=im[a+'-'+k];$('pic').style.display=photo?'block':'none';$('details').textContent=photo?'תצלום מול המודל הסופי. שימו לב להבדלי הפרספקטיבה ולמטוסים שמסתירים את השפה.':desc[j];$('right').textContent='סבב '+b;$('left').textContent=photo?'תצלום':a?'סבב '+a:'מודל בסיס';[...$('nav').children].forEach((el,i)=>el.className=!photo&&j==i?'on':'');$('slide').value=50;move()}
function move(){let v=$('slide').value;$('mark').style.left=v+'%';$('old').style.clipPath='inset(0 '+(100-v)+'% 0 0)';$('pic').style.opacity=v/100;for(let k of ['old','mark'])$(k).style.display=photo?'none':'block'}
$('pic').src=im.photo;$('ref').onclick=()=>{photo=!photo;j=0;$('angle').value='top';show()};$('angle').onchange=()=>{photo=false;show()};$('slide').oninput=move;$('angle').value='edge';show()</script></html>''')
