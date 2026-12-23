"""Bundle the viewer, three.js, the aircraft and the pose tables into one offline HTML file.
Run: python standalone.py ../F18F-Lights-Afterburner.html (needs esbuild and three@0.180.0 in a node_modules folder here or above)"""
import base64,pathlib,re,subprocess,sys
web=pathlib.Path(__file__).resolve().parent; h=(web/'index.html').read_text(); main=(web/'main.js').read_text()
js=subprocess.run(['npx','esbuild',str(web/'main.js'),'--bundle','--format=esm','--minify','--target=es2022'],capture_output=True,check=True).stdout.decode().replace('</script','<\\/script')
files=re.findall(r"'([^']+)'",re.search(r'const FILES=\[(.*?)\]',main)[1]); data=','.join(f'"{f}":"{base64.b64encode((web/f).read_bytes()).decode()}"' for f in files)
h=re.sub(r'<script type="importmap">.*?</script>\n','',h); i=h.index('<script type="module"')
pathlib.Path(sys.argv[1]).write_text(h[:i]+'<script>self.SIM_FILES={'+data+'}</script>\n<script type="module">'+js+'</script>\n</body></html>\n')
