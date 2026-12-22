from pathlib import Path
import csv,re,shutil,json,html
from PIL import Image
R=Path('Ford')
refs=dict(A='https://www.airlant.usff.navy.mil/Organization/Aircraft-Carriers/USS-Gerald-R-Ford-CVN-78/Command-History/',B='https://www.airpac.navy.mil/Organization/Distinguished-Visitor-Info/Important-Links-and-Info/',C='https://www.hii.com/news/photo-release-final-aircraft-elevator-installed-on-gerald-r-ford-cvn-78',D='https://events.tvworldwide.com/Events/HII-NNS/CVN-78-Island-Landing?Cap=Events%2FHIINNS%2F130126_CVN78_Island_Landing.xml&VID=HIINNS%2F130126_CVN78_Island_Landing.flv',E='https://lynceans.org/wp-content/uploads/2018/07/Marine-Nuclear-Power-1939-2018_Part-2B_USA_surface-ships.pdf#page=120',F='https://dev.epicgames.com/documentation/unreal-engine/importing-static-meshes-in-unreal-engine',G='https://dev.epicgames.com/documentation/unreal-engine/fbx-static-mesh-pipeline-in-unreal-engine',H='https://www.dvidshub.net/about/copyright',I='https://ws15.marinelink.com/news/newbuild-aircraft-carrier351090')
s='''<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CVN 78 • Ford</title><style>
body{margin:auto;padding:4vw;max-width:1100px;background:#eff3f5;color:#123249;font:17px/1.65 Arial}a{color:#07685e}header{background:#102f44;color:white;padding:25px}h1{line-height:1.15;font-size:clamp(26px,5vw,55px);margin:12px 0}h2{margin-top:42px;border-top:2px solid #aac1cc;padding-top:14px}img{width:100%;display:block}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,295px),1fr));gap:16px}article,aside{background:white;padding:15px}article img{height:205px;object-fit:contain;background:#102f44}small{display:block;color:#527084}td,th{padding:7px;border-bottom:1px solid #ccd9dd;text-align:right}table{width:100%;border-collapse:collapse;background:white;font-size:15px}div{overflow:auto}nav a{display:inline-block;padding:10px}li{margin-bottom:9px}code{direction:ltr;display:inline-block}</style>
<header><b>UE5 &nbsp; / &nbsp; CVN–78 &nbsp; / &nbsp; 01</b><h1>USS Gerald R. Ford</h1>מדריך מידול חיצוני בקנה מידה 1:1 • תצורת ייחוס מ־19 במרץ 2023</header>
<nav><a href="#scale">מידות</a><a href="#plans">שרטוטים</a><a href="#photos">תצלומים</a><a href="#mat">חומרים</a><a href="#ue">תהליך עבודה</a><a href="#links">מקורות</a></nav>
<a href="Photos/01_Top.jpg"><img src="Photos/01_Top.jpg"></a>
<small>01 • צילום US Navy / Jackson Adkins, DVIDS 7694421. החרטום מימין. לחיצה על כל תמונה פותחת את הקובץ המקומי.</small>
<h2 id="scale">01　מידות ובחירת קנה מידה</h2>
<p>התחל עם <a href="Model/Ford.glb">מודל המסות</a>. הקובץ כולל גוף מעל המים, סיפון, אי, גשר, תורן וסימוני מעליות. הוא מיועד לבדיקת פרופורציות ומצלמות. אין בו תחתית, חללים פנימיים, UV סופי, אנימציה או התנגשות מוכנה.</p>'''
def table(name,rows):
 global s
 with open(R/('Data/'+name+'.csv'),'w',encoding='utf-8-sig') as f:csv.writer(f).writerows(rows)
 s+='<div><table>'+''.join('<tr>'+''.join('<td>'+str(a)+'</td>' for a in row)+'</tr>' for row in rows)+'</table></div><a href="Data/'+name+'.csv">טבלה להורדה</a>'
rows=[['רכיב','רגל','מטר','ס״מ ב־UE','מקור והסתייגות']]
for key,ft,note in [('אורך כולל',1106,'A • דף הספינה'),('רוחב סיפון מרבי',256,'A • מעטפת'),('רוחב גוף מנחה',134,'B • נתון כללי, לא חתך מדוד'),('בסיס האי לאורך',60,'D / I • בעת התקנה'),('בסיס האי לרוחב',30,'D / I'),('גובה יחידת האי',72,'D • בלי התורן במודל'),('מעלית מטוסים לאורך',85,'C • המעלית האחרונה שהותקנה'),('מעלית לרוחב',52,'C • אותה מעלית')]:rows.append([key,ft,round(ft*.3048,4),round(ft*30.48,2),note])
rows+= [['גובה הסיפון מעל הים','—',20,2000,'הנחת עבודה בלבד'],['עובי חזותי של שפת הסיפון','—',1.4,140,'ערך עזר למודל בלבד']]
table('Dimensions',rows)
s+='''<p>דף A מציין 1,106 רגל. במקור הכללי B מופיע גם אורך 1,092 רגל. כאן נבחר הנתון הספציפי לספינה. אין להסיק מהפער מהו אורך קו המים. מידות ההמרה מדויקות חשבונית בלבד. מיקומי המעליות משוערים ובמודל שוכפלה מידה של מעלית אחת לשלושת הסימונים.</p>
<h2 id="plans">02　שרטוטי עזר</h2>
<aside>באיור ההשוואה <a href="'''+refs['E']+'''">בעמוד 120</a> מופיע פתח נוסף מאחורי האי בדופן ימין. בתצלום 01 חפש שני משטחים תחומים לפני האי בצד התחתון של התמונה ואחד משמאל למעלה, סמוך לירכתיים. בתצלום 07 רואים את הפתחים מתחת לסיפון. המספנה מאשרת שלוש מעליות מטוסים בסך הכול. היעזר בתצלומים למיקום. האיור החיצוני אינו תכנית מספנה מאומתת.</aside>'''
for a in ['Plan','Starboard']:s+=f'<a href="Drawings/{a}.png"><img src="Drawings/{a}.png"></a><a href="Drawings/{a}.svg">{a} • SVG</a>'
s+='''<p>כל מרווח ברשת הוא 25 מ׳. הירוק מסמן את האי והכתום את אזורי המעליות. <a href="Data/Deck.csv">נקודות המתאר</a> נדגמו ידנית מתמונה 01 ונמתחו בנפרד לאורך ולרוחב. הראשית בירכתיים על ציר האורך, X לכיוון החרטום וערכי Y חיוביים לצד ימין של הספינה. זו מוסכמת הטבלה. בקובץ glTF ציר הגובה הוא Y והכיוון החיובי בטבלת הרוחב מומר ל־Z שלילי. בדוק כיוונים אחרי ייבוא. הפרספקטיבה והצללים מגבילים את הדיוק. מבט הצד סכמטי במיוחד באזור החרטום, הפתחים וקו המים.</p>
<h2 id="photos">03　גלריית עבודה</h2><p>תמונות 01–06 שייכות לאותה סדרה. שאר התמונות משנים שונות ומשמשות לפרטים, חומר ותאורה. קישורי המקור מובילים לקרדיט ולמידע על שימוש חוזר.</p><section>'''
urls=json.load(open('urls'));ds={int(u.split('/')[4]):u for u in open('ds').read().split()}
data=[['file','width','height','credit','source','study']]
for k,row in enumerate('''7694421 Top קו המתאר, שברי הזווית, סימוני הסיפון והמעליות
7694411 Port דופן שמאל והבליטה של שטח הנחיתה
7694412 Starboard דופן ימין, מיקום האי והמרווחים לאורך הדופן
7694413 Stern ירכתיים, מרפסות והצל מתחת לשפת הסיפון
7694416 Bow מבט חזיתי לבדיקת רוחב החרטום והאי
7694418 Aft מיקום האי ביחס למשטח הנחיתה האלכסוני
1 Bays שתי מעליות ימין לפני האי והפתחים שמתחתיהן, 2017
0 BowClean חרטום וסיפון פנוי באור נגדי, 2017
10 AtSea צבע הגוף ומפגש עם המים, 2022
17 Overhang תחתית בליטת החרטום במבט נמוך
1925886 Surface תקריב מרקם הסיפון, פס צבוע ותפר
6590380 Edge מעקה, שפה ורציף צד
10090391 Paint כתובות אזהרה ושכבות צבע על האי
8930505 Platform גימור מתכת צבועה בקצה פלטפורמה
9461244 Night השתקפות פסי סימון באור לילה
9455136 Lighting תאורה אדומה מקומית בעבודת לילה
8710276 Glare ברק הסיפון מול אור נמוך
8710280 Tractor רכב שירות וקנה מידה למטוס
9405395 Hangar תקרת האנגר, קורות ותאורה
9756831 Wall צבע קירות, קורות וצנרת בהאנגר
7 Berth דוגמת מגורי צוות לצבע ולחומרים
9 Propeller קנה מידה וגימור להב בזמן בנייה'''.splitlines(),1):
 i,n,desc=row.split(' ',2);i=int(i);file=f'Photos/{k:02}_{n}.jpg';shutil.copyfile(str(i)+'.jpg',R/file)
 with Image.open(R/file) as im:w,h=im.size;im.verify()
 if i in ds:
  url=ds[i];m=re.search('Photo by ([^<]*?)via DVIDS',open('d'+str(i)).read());credit=m[1]+'via DVIDS' if m else 'US Navy / DVIDS'
 else:url='https://commons.wikimedia.org/wiki/File:'+urls[i][5:];credit='Wikimedia Commons • see file page'
 data.append([file,w,h,credit,url,desc])
 s+=f'<article><a href="{file}"><img loading="lazy" src="{file}"></a><b dir="ltr">{k:02} / {n}</b><br>{desc}<small dir="ltr">{w} × {h} · {html.escape(credit)}</small><a href="{url}">מקור</a></article>'
with open(R/'Data/Photos.csv','w',encoding='utf-8-sig') as f:csv.writer(f).writerows(data)
s+='''</section><h2 id="mat">04　חומרי PBR</h2><p>ערכי פתיחה אמנותיים בתאורה ניטרלית. קודי הצבע הם sRGB. אלה אינם מפרטי צבע רשמיים או מדידות של החומרים בספינה. על פלדה צבועה השכבה הנראית היא הצבע ולכן Metallic נשאר אפס.</p>'''
table('Materials',[['משטח','sRGB','Roughness','Metallic','פרט חזותי'],['סיפון מחוספס','#41454A',.86,0,'גרגר עדין ב־Normal וכתמי גומי רחבים'],['גוף צבוע','#87939C',.62,0,'נזילה חלשה מתחת לפתחים'],['מבנה האי','#98A3AB',.56,0,'הבדלים קטנים בין לוחות'],['פס לבן','#D3D2C7',.71,0,'שחיקה לא אחידה בקצה'],['פס צהוב','#D3A243',.69,0,'להשאיר את גרעיניות הסיפון'],['זכוכית כהה','#233844',.13,0,'השתקפות שמיים ומסגרת נפרדת'],['פלדה חשופה','#ADB0B2',.38,1,'רק אזורי מתכת ללא ציפוי'],['פס קו מים','#22272B',.49,0,'שינוי ברק מקומי לפי רטיבות']])
s+='''<h2 id="ue">05　סדר עבודה ב־Unreal Engine 5</h2>
<ol><li><b>בדיקת ייבוא.</b> פתח את ה־GLB ב־Blender או ייבא כ־glTF בגרסת UE התומכת בכך. אם החומרים או הצירים לא עוברים היטב, ייצא מ־Blender כ־FBX עם טרנספורמציות מוחלות. בדוק מול קובייה של מטר ואורך כולל של 33,711 ס״מ בקירוב. השאר את האי מימין כשפניך אל החרטום.</li>
<li><b>צללית.</b> הצב מצלמות מבט־על, חזית, צד וירכתיים. התאם תחילה לתמונות 01–06. בנה גוף באמצעות חתכים רוחביים והחלק ביניהם. הצר את החרטום מתחת לסיפון. אפשר לשקף את גוף הבסיס. את הסיפון האסימטרי יש למדל בנפרד.</li>
<li><b>מדרגות הדופן.</b> החלף את הקירות הישרים בבליטות נתמכות, מרפסות ופתחים עם עומק. השווה לתמונות 04, 07 ו־10 באור צד. חתוך את הפתחים לפני הוספת מעקות. החלף כל סימון מעלית במשטח נפרד עם ציר מקומי.</li>
<li><b>האי.</b> בנה קומות מדורגות מהבסיס כלפי מעלה, פסי חלונות שקועים, מסגרות, מרפסות, תורן וכיפות. קבע את גודל המספר 78 לפי תמונה 03. בדוק את הצללית מול 05 לפני הוספת פרטים קטנים.</li>
<li><b>סיפון.</b> מקם את מסלולי הצבע כשכבת וקטור מעל 01. צור מסכות נפרדות לפסים, למספר ולסימני צמיגים. תן עדיפות לאריחי מרקם הניתנים לחזרה על פני תמונה אחת לכל האורך. השתמש ב־Decals לשחיקה מקומית ובמופעים חוזרים לנקודות קשירה, עמודים ומעקות.</li>
<li><b>ארגון.</b> צור BP_Ford עם שורש אחד. שמור רכיבים נפרדים לגוף, לסיפון, לאי ולחלקים נעים. השתמש בהתנגשות פשוטה למשטחי הליכה. התחל במים שטוחים, הוסף גלים ושובל אחרי שהצללית עוברת בדיקה.</li>
<li><b>אימות.</b> בדוק ממרחק 500 מ׳, 50 מ׳ ומגובה עין 1.75 מ׳. ודא שאין ריצוד פסים, אור דרך קירות או חדירת מים. מדוד זמן פריים במחשב היעד. אם המטרה היא 60 תמונות בשנייה, תקציב הסצנה כולה הוא כ־16.7 מילישניות.</li></ol>
<aside>לסיור רגלי, בחר תחילה מקטע אחד של 20 מטר לצד האי. השלם בו חומר, תאורה והתנגשות ורק אז שכפל רכיבים לשאר הספינה. למבט אווירי העדף את הסיפון והצללית. למודל במבדוק יידרשו מקורות נוספים לגוף התת־ימי. אין כאן תכניות פנים מאומתות.</aside>
<h2 id="links">06　מקורות</h2><a href="Data/Photos.csv">מפתח תמונות וקרדיטים</a><ul>'''
for (key,url),title in zip(refs.items(),['הצי האמריקאי • דף CVN 78','הצי • נתוני השוואה כלליים','HII • התקנת מעלית המטוסים השלישית','אירוע התקנת האי • מידות היחידה','איור השוואה • עמוד 120','Epic • ייבוא וקנה מידה','Epic • FBX','DVIDS • תנאי שימוש','MarineLink • מידות בסיס האי']):s+=f'<li>{key}　<a href="{url}">{title}</a></li>'
(R/'START.html').write_text(s+'</ul></html>')
