const fs=require('fs'),v=require('gltf-validator')
v.validateBytes(new Uint8Array(fs.readFileSync('KCR144_Y01.glb')),{maxIssues:20}).then(r=>{fs.writeFileSync('work/gltf.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r.issues).slice(0,1100));console.log(r.info)})
