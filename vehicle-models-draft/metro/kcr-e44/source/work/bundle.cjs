const fs=require('fs'),es=require('esbuild')
let js=es.buildSync({entryPoints:['work/view.js'],write:false,bundle:true,minify:true,legalComments:'inline',target:['es2020']}).outputFiles[0].text
let html=fs.readFileSync('work/view.html','utf8').replace('LIBRARYCODE',()=> '/*'+fs.readFileSync('work/node_modules/three/LICENSE','utf8')+'\n'+fs.readFileSync('work/fflate.txt','utf8')+'*/\n'+js).replace('MODELBASE64',()=>require('zlib').deflateSync(fs.readFileSync('KCR144_Y01.glb')).toString('base64').match(/.{1,12000}/g).map(v=>'<script>RAILDATA.push("'+v+'")</script>').join(''))
fs.writeFileSync('KCR144_Viewer.html',html)
