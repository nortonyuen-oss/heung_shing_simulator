const path='/home/user/heung_shing_simulator';
const fs=require('node:fs'), os=require('node:os'), P=require('node:path');
const { chromium } = require(path+'/node_modules/playwright-core');
const { startGameServer } = require(path+'/server');
const OUT='/tmp/claude-0/s/207773479078/scratchpad/shots/';
(async()=>{
  const tmp=fs.mkdtempSync(P.join(os.tmpdir(),'park-')); const errors=[]; let server,browser;
  try{
    server=await startGameServer({port:0,dbPath:P.join(tmp,'g.sqlite')});
    browser=await chromium.launch({headless:true,executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({viewport:{width:1500,height:940},deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://cdn.jsdelivr.net/npm/phaser@3.60.0/dist/phaser.js',r=>r.fulfill({path:require.resolve(path+'/node_modules/phaser/dist/phaser.js'),contentType:'text/javascript'}));
    await page.goto(server.url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof gameReady!=='undefined'&&gameReady,null,{timeout:120000});
    const info=await page.evaluate(async()=>{
      setUiProfilePreference('desktop'); setLanguage('zhHant'); setAttractModeEnabled(false);
      await startNewGame('park smoke',{}); setGameSpeed(GAME_SPEEDS.PAUSED);
      city.sandbox=true; city.budget=5e6; city.population=200000;
      let spot=null;
      for(let r=4;r<mapData.length-20&&!spot;r+=2) for(let c=4;c<mapData[0].length-20;c+=2) if(canPlaceBuildingFootprint(r,c,12,12)&&canPlaceBuildingFootprint(r,c+12,6,6)&&canPlaceBuildingFootprint(r,c-6,6,6)&&Math.abs(getBuildingElevationOffset(r,c,12,12))<1&&Math.abs(getBuildingElevationOffset(r,c+12,6,6))<1&&Math.abs(getBuildingElevationOffset(r,c-6,6,6))<1){spot=[r,c];break;}
      if(!spot){const o=[];for(let r=4;r<mapData.length-20;r+=12)for(let c=4;c<mapData[0].length-20;c+=12)o.push(getBuildingElevationOffset(r,c,12,12));return {noSpot:o.slice(0,30)};} const [r,c]=spot;
      placeInfraBuilding(activeScene,r,c,'airport');
      const out={spot,bad:whyNotAirportTerminal(r+3,c+12),badFar:whyNotAirportTerminal(r,c+20),good1:whyNotAirportTerminal(r,c+12),good2:whyNotAirportTerminal(r,c-6)};
      placeInfraBuilding(activeScene,r,c+12,'airport_terminal'); placeInfraBuilding(activeScene,r,c-6,'airport_terminal');
      window.__spot=spot; window.__spawn=async()=>{
        requestAircraftBundle(activeScene);
        for(let i=0;i<60&&!aircraftBundleIsReady(activeScene);i++) await new Promise(r=>setTimeout(r,500));
        const entry=getAircraftAirportEntries()[0]; const state=getAircraftVisualState(activeScene);
        const as={cooldownMs:1e12,events:[]}; state.airportStates.set(entry.id,as);
        Math.random=()=>0.5;
        for(const key of getAircraftGateKeys()) spawnAircraft(activeScene,state,as,entry,key);
        as.events.forEach(e=>{ e.phase='parked'; e.dwellMs=1e12; e.distance=e.route.taxiInDistance; e.lastLogical=evaluateVesselLogicalTrack(e.route.groundTrack,e.route.taxiInDistance); });
        return as.events.length;
      };
      window.__center=()=>{
        const [r,c]=window.__spot; const a=getBuildingAnchor(r,c,12,12), b=getBuildingAnchor(r,c+12,6,6), d=getBuildingAnchor(r,c-6,6,6);
        const cam=activeScene.cameras.main; cam.setZoom(0.62);
        cam.centerOn((a.x+b.x+d.x)/3+activeScene.offsetX,(a.y+b.y+d.y)/3+activeScene.offsetY-120); updateTerrainViewportCulling(activeScene,true);
      };
      return out;
    });
    console.log(JSON.stringify({spot:info.spot}));
    for(let rot=0;rot<4;rot++){
      if(rot>0) await page.evaluate(()=>rotateMap(activeScene,1));
      await page.waitForTimeout(1200);
      const n=await page.evaluate(async()=>{ window.__center(); return await window.__spawn(); });
      await page.waitForTimeout(1800);
      await page.screenshot({path:OUT+`rotsweep${rot}.png`});
      console.log('rot',rot,'planes',n);
    }
  } catch(e){ console.log('FAILED:',e.message.slice(0,600)); } finally { if(browser) await browser.close(); if(server) await server.close?.(); console.log('errors:',JSON.stringify(errors.slice(0,4))); process.exit(0); }
})();
