import json,struct,numpy as np,sys,subprocess,tempfile,pathlib
raw=pathlib.Path(sys.argv[1]).read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
j=json.loads(raw[20:20+n])
assert 'Tie-downs' in j['nodes'][14]['name']
del j['nodes'][14]['mesh']
a=j['accessors'][0]; v=j['bufferViews'][a['bufferView']]
p=np.frombuffer(raw,'<f4',count=a['count']*3,offset=28+n+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3)
w=p[p[:,1]<0.05]
xs=np.unique(w[:,0]);print(w.shape,xs[:5],xs[-5:])
profile=[[round(float(x)-168,3),round(float(abs(w[w[:,0]==x,2]).max()),3)] for x in xs]
open('profile.json','w').write(json.dumps(profile))
b=json.dumps(j).encode();b+=b' '*(-len(b)%4)
with tempfile.TemporaryDirectory() as d:
 f=pathlib.Path(d)/'source.glb'
 f.write_bytes(raw[:8]+struct.pack('<II',len(raw)+len(b)-n,len(b))+raw[16:20]+b+raw[20+n:])
 subprocess.run(['npx','--no-install','gltfpack','-i',str(f),'-o','carrier.glb','-cc','-vp','16','-kn'],check=True)
