import re,subprocess,concurrent.futures as cf,json,os,urllib.parse as up
def grab(p):
 u,f=p
 if not os.path.exists(f):subprocess.run(['curl','-sLf','--max-time','35',u,'-o',f])
def batch(ls):
 with cf.ThreadPoolExecutor(8) as pool:list(pool.map(grab,ls))
batch([('https://commons.wikimedia.org/wiki/Category:'+a,b) for a,b in zip(['General_views_of_USS_Gerald_R._Ford_(CVN-78)','Aboard_USS_Gerald_R._Ford_(CVN-78)','USS_Gerald_R._Ford_(CVN-78)_in_dry_dock','Bridge_of_the_USS_Gerald_R._Ford','Island_of_USS_Gerald_R._Ford_(CVN-78)','USS_Gerald_R._Ford_(CVN-78)_flight_deck','USS_Gerald_R._Ford_(CVN-78)_hangar_deck'],['gen','aboard','dry','bridge','island','flight','hangar'])])
urls=[]
for f in ['class1','wiki','gen','dry','aboard','bridge','island','flight','hangar','cat1']:
 if not os.path.exists(f):continue
 for s in re.findall(r'/commons/thumb/([a-f0-9]/\w\w/[^/"]+?\.jpe?g)/',open(f).read(),re.I):
  if s not in urls:
   print(len(urls),f,up.unquote(s[5:])[:75])
   urls.append(s)
json.dump(urls,open('urls','w'))
if __name__=='__main__':batch([('https://upload.wikimedia.org/wikipedia/commons/'+s,str(i)+'.jpg') for i,s in enumerate(urls) if i in [0,1,2,7,9,10,11] or 17<=i<40])
