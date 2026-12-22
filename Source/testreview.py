from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/ch',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':900,'height':800});t.goto('file:///mnt/data/Ford-Compare.html')
 for i in range(6):
  t.locator('nav button').nth(i).click();t.evaluate('Promise.all([now.decode(),old.decode()])')
 t.click('#ref');t.locator('section').screenshot(path='/tmp/top.png')
