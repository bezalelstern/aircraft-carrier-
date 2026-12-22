exec(open("bplan.py").read().split("tracks=")[0])
for k,ps in json.load(open('/tmp/bcheck.json')).items():
 a=np.array(ps);b=~contains_xy(deck.buffer(.001),a[:,0],a[:,1])
 if b.sum():print(k,b.sum(),a[b][:2])
