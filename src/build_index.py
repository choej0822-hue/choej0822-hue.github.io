"""Rebuild launch/site/index.html (the GitHub Pages page) from the single-file app honnolgak.html.
Same recipe as the original build_site.py: generated <head> with PWA tags, the app's own <style> with the
display face swapped for the self-hosted subset (fonts/display.woff, already on the site), the app body,
and the service worker registration. Only index.html is written; icons, fonts, sw.js, privacy.html on the
site stay as they are.
"""
import os, re, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join('src', 'honnolgak.html')
OUT = sys.argv[2] if len(sys.argv) > 2 else 'index.html'
GH_ID = 'choej0822-hue'
SITE = 'honjanolja.com'   # main address (Cloudflare); the GitHub Pages copy redirects here

html = open(SRC, encoding='utf-8').read()
style = re.search(r'<style>\n(.*?)</style>', html, re.S).group(1)
body = html[html.index('<div class="app" id="app">'):]

style = style.replace('--font-display:"Black Han Sans",', '--font-display:"Honja Display",')
assert '"Honja Display"' in style
font_face = ('@font-face{font-family:"Honja Display";src:url("fonts/display.woff") format("woff");'
             'font-weight:400;font-style:normal;font-display:swap}\n')
pwa_css = ('\n/* installed app: keep clear of the status bar and the gesture bar */\n'
           '.top{padding-top:max(10px,env(safe-area-inset-top))}\n'
           '.tabbar{padding-bottom:env(safe-area-inset-bottom)}\n'
           '.toast{bottom:calc(76px + env(safe-area-inset-bottom))}\n')

TITLE = '혼자놀자 - 서울 혼놀 코스·지도'
DESC = '시간·예산·기분만 고르면 서울 혼놀 코스를 동선까지 짜 드려요. 서울 25개 구 혼놀 명소와 혼놀 지도.'

head = f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{TITLE}</title>
<script>(function(){{var h=location.hostname;if(h==='{GH_ID}.github.io'||h==='www.{SITE}'||/\\.workers\\.dev$/.test(h)){{location.replace('https://{SITE}'+location.pathname+location.search+location.hash)}}}})()</script>
<meta name="description" content="{DESC}">
<meta name="theme-color" content="#EBF0F3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0B1520" media="(prefers-color-scheme: dark)">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="혼자놀자">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<!-- 공유 미리보기 -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="혼자놀자">
<meta property="og:title" content="{TITLE}">
<meta property="og:description" content="{DESC}">
<meta property="og:url" content="https://{SITE}/">
<link rel="canonical" href="https://{SITE}/">
<meta property="og:image" content="https://{SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="fonts/display.woff" as="font" type="font/woff" crossorigin>
<script>try{{var t=localStorage.getItem('honjanolja.theme.v1');if(t==='light'||t==='dark'||t==='black')document.documentElement.setAttribute('data-theme',t)}}catch(e){{}}</script>
<style>
{font_face}{style}{pwa_css}</style>
</head>
<body>
'''
sw_reg = '''<script>
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
</script>
'''
body = body.rstrip()
assert body.endswith('</script>')
index = head + body + '\n' + sw_reg + '</body>\n</html>\n'
if os.path.dirname(OUT): os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(index)
print('index.html built:', OUT, len(index.encode('utf-8')), 'bytes')
