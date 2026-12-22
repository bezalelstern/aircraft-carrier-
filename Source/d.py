from get import *
def getd(s):
 i=s.split('/')[4];f='d'+i
 grab((s,f))
 if os.path.exists(f):
  m=re.search(r'http[^"<> ]+cloudfront.net/[^"<> ]+jpg',open(f).read())
  if m:
   url=m[0];print(i,url,flush=True);grab((url,i+'.jpg'))
with cf.ThreadPoolExecutor(5) as pool:list(pool.map(getd,open('ds').read().split()))
