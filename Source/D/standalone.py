"""Bundle Web/index.html, three.js and the web GLB files into one offline HTML file. usage: standalone.py SITE_DIR OUT.html (needs esbuild and three@0.180.0 in node_modules)"""
import sys,re,base64,subprocess,pathlib
site=pathlib.Path(sys.argv[1]);h=(site/'index.html').read_text()
js=re.search(r'<script type="module">\n(.*?)</script>',h,re.S)[1]
out=subprocess.run(['npx','esbuild','--bundle','--format=esm','--minify','--loader=js','--target=es2022'],input=js.encode(),capture_output=True,check=True).stdout.decode().replace('</script','<\\/script')
glb=','.join('"%s":"%s"'%(n,base64.b64encode((site/n).read_bytes()).decode()) for n in dict.fromkeys(re.findall(r"'([^']+\.glb)'",h)))
h=re.sub(r'<script type="importmap">.*?</script>\n','',h);i=h.index('<script type="module">')
pathlib.Path(sys.argv[2]).write_text(h[:i]+'<script>self.FORD_GLB={'+glb+'}</script>\n<script type="module">'+out+'</script>\n</body></html>\n')
