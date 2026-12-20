import json
from PIL import Image, ImageDraw, ImageFont
SRC='/home/user/heung_shing_simulator/Models/airPort/12x12/airport12-01.png'
OUT='/home/user/heung_shing_simulator/airport-parts-draft/'
im=Image.open(SRC).convert('RGBA')
TW=1574/12  # tile width px (diamond 237..1811)
# id, 名, group, bbox(x0,y0,x1,y1), note
P=[
('T01','客運大樓北翼（平頂辦公樓）','terminal',(845,205,1020,310),'平頂+空調機組，可作大樓北端收口'),
('T02','客運大樓連廊（玻璃立面）','terminal',(925,260,1105,395),'低層玻璃段，連接各大廳，可重複延長'),
('T03','拱形大廳A（玻璃山牆）','terminal',(1010,305,1185,415),'帶玻璃端立面，適合作大樓中段標誌'),
('T04','拱形大廳B（長拱頂）','terminal',(1095,350,1385,505),'重複拱肋，最適合沿軸線複製延長'),
('T05','客運大樓南翼（多層辦公）','terminal',(1325,475,1510,575),'多層矩形樓，可作南端收口'),
('T06','控制塔','terminal',(1190,228,1250,392),'獨立高物件，需摳圖'),
('G01','空橋 1','gatebridge',(825,280,895,345),''),
('G02','空橋 2','gatebridge',(888,305,955,375),''),
('G03','空橋 3','gatebridge',(955,348,1025,410),''),
('G04','空橋 4','gatebridge',(1038,395,1105,452),''),
('G05','空橋 5','gatebridge',(1100,425,1170,482),''),
('G06','空橋 6','gatebridge',(1183,470,1250,525),''),
('G07','空橋 7','gatebridge',(1265,512,1335,568),''),
('G08','空橋 8','gatebridge',(1328,540,1398,597),''),
('C01','貨運倉庫／機庫（藍頂×2）','cargo',(360,490,520,595),'兩座藍色屋頂，貨運階段用'),
('C02','圓形儲罐組（×4）','cargo',(315,475,428,535),''),
('C03','直升機坪（西北）','cargo',(288,532,332,560),'平面，建議程式重畫'),
('C04','直升機坪（西南）','cargo',(422,606,466,630),'平面，建議程式重畫'),
('C05','貨車／地勤車群','cargo',(540,535,595,575),''),
('S01','維修機庫（灰頂）+車輛','service',(655,675,805,775),'灰頂粉牆，可作新維修區'),
('S02','紅白通訊塔','service',(788,738,818,818),'細高物件，需摳圖'),
('S03','藍色小屋+地勤設備','service',(865,820,915,860),''),
('S04','燃油儲罐（×2）','service',(938,805,1038,885),'可複製成油庫'),
('S05','直升機坪（東南）','service',(1052,868,1102,902),'平面，建議程式重畫'),
('S06','直升機坪（南）','service',(998,902,1052,925),'平面，建議程式重畫'),
('K01','停車場（北）','parking',(1000,190,1285,305),'平面+車輛，可程式鋪'),
('K02','停車場（東）','parking',(1262,330,1500,455),'平面+車輛，可程式鋪'),
]
man=[]
for pid,name,g,bb,note in P:
    c=im.crop(bb); c.save(OUT+f'parts/{pid}.png')
    man.append(dict(id=pid,name=name,group=g,bbox=bb,size=[bb[2]-bb[0],bb[3]-bb[1]],tiles_wide=round((bb[2]-bb[0])/TW,2),note=note))
json.dump(dict(source='Models/airPort/12x12/airport12-01.png',tile_width_px=round(TW,1),tile_height_px=round(817/12,1),parts=man),open(OUT+'manifest.json','w'),ensure_ascii=False,indent=1)
# annotated overview
bg=Image.new('RGBA',im.size,(40,40,40,255)); bg.alpha_composite(im)
d=ImageDraw.Draw(bg); f=ImageFont.load_default(size=22)
col={'terminal':(255,80,80),'gatebridge':(80,200,255),'cargo':(255,200,0),'service':(120,255,120),'parking':(255,140,255)}
for pid,name,g,bb,note in P:
    d.rectangle(bb,outline=col[g],width=3); d.text((bb[0]+2,bb[1]-24),pid,fill=col[g],font=f,stroke_width=2,stroke_fill=(0,0,0))
bg.convert('RGB').save(OUT+'overview-annotated.png')
# contact sheet (ASCII labels)
cell=(300,230); cols=5; rows=(len(P)+cols-1)//cols
sheet=Image.new('RGB',(cols*cell[0],rows*cell[1]),(55,55,55)); sd=ImageDraw.Draw(sheet)
for i,(pid,name,g,bb,note) in enumerate(P):
    c=Image.open(OUT+f'parts/{pid}.png'); c.thumbnail((cell[0]-20,cell[1]-50))
    x=(i%cols)*cell[0]; y=(i//cols)*cell[1]
    tile=Image.new('RGBA',c.size,(90,90,90,255)); tile.alpha_composite(c)
    sheet.paste(tile.convert('RGB'),(x+10,y+30)); sd.text((x+10,y+5),pid+f'  {bb[2]-bb[0]}x{bb[3]-bb[1]}',fill=col[g],font=f)
sheet.save(OUT+'contact-sheet.png')
print(len(P))
