"""Bundle the page, three.js, the models and the pose tables into one offline HTML file.
Run: python standalone.py ../Ford-F18F-Simulation.html (needs esbuild and three@0.180.0 in a node_modules folder here or above)"""
import base64,pathlib,re,subprocess,sys
web=pathlib.Path(__file__).resolve().parent.parent/'Web'; h=(web/'index.html').read_text(); main=(web/'main.js').read_text()
js=subprocess.run(['npx','esbuild','--bundle','--format=esm','--minify','--loader=js','--target=es2022'],input=main.replace("'./sim.js'",repr(str(web/'sim.js'))).encode(),capture_output=True,check=True).stdout.decode().replace('</script','<\\/script')
files=re.findall(r"'([^']+)'",re.search(r'const FILES=\[(.*?)\]',main)[1]); data=','.join(f'"{f}":"{base64.b64encode((web/f).read_bytes()).decode()}"' for f in files)
h=re.sub(r'<script type="importmap">.*?</script>\n','',h); i=h.index('<script type="module"')
pathlib.Path(sys.argv[1]).write_text(h[:i]+'<script>self.SIM_FILES={'+data+'}</script>\n<script type="module">'+js+'</script>\n</body></html>\n')
