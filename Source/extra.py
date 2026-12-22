from get import *
idx=[8,13,40,41,54,89,104,105,107,110]
for t in ['bridge','island','flight','hangar']:
 a=[int(l.split()[0]) for l in open('list2') if l.split()[1]==t]
 idx+=a[::max(1,len(a)//9)][:10]
batch([('https://upload.wikimedia.org/wikipedia/commons/'+urls[i],str(i)+'.jpg') for i in idx])
