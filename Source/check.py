from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/ch',args=['--no-sandbox'])
 for js in [True,False]:
  t=b.new_page(viewport={'width':390,'height':844},has_touch=True,java_script_enabled=js)
  t.goto('file:///mnt/data/Ford-Compare-v2.html')
  assert t.locator('article img').count()==10
  assert t.locator('article img').first.is_visible()
  if js:
   for i in range(6):
    t.locator('nav button').nth(i).tap()
    for k in ['overall','bulb','bow','stern','quarter','edge','side','top']:
     t.select_option('#angle',k);t.evaluate('Promise.all([now.decode(),old.decode()])')
   t.tap('#ref');t.locator('section').tap(position={'x':80,'y':40});print(t.input_value('#slide'))
   t.tap('#ref');t.locator('nav button').last.tap();t.screenshot(path='/tmp/mobile.png')
  else:t.pdf(path='/mnt/data/Ford-Pairs.pdf',prefer_css_page_size=True,print_background=True)
