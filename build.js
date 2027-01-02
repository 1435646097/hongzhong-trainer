// One portable HTML file. Only the LAN server enables shared progress.
const fs=require('node:fs');
const read=name=>fs.readFileSync(`${__dirname}/src/${name}`,'utf8');
const scripts=['engine','flexible','table','challenges','kong','lessons','progress','coach','art','landscape','app','storage'].map(n=>read(n+'.js')).join('\n');
const page=`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#092e2e"><title>红中练习室 · 湖南麻将</title>
<style>${read('style.css')}</style>
</head>
<body>
<canvas id="landscape" aria-hidden="true"></canvas>
<header><div class="brand"><span class="logo"></span>红中练习室</div><nav></nav></header>
<div id="saveStatus" role="status"></div>
<main id="game"></main>
<dialog aria-labelledby="dialogTitle"><div id="popup"></div></dialog>
<dialog id="savePanel" aria-labelledby="saveTitle"></dialog>
<script>${scripts}</script>
</body></html>`;
fs.writeFileSync(`${__dirname}/index.html`,page);
