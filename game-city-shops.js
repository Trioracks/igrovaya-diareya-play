(function (root) {
  "use strict";

  // Original 4 × 6 enamel-sign lettering, stored one hexadecimal nibble per row.
  const lettering = {
    "Д": "67775f", "О": "699996", "М": "9ff999", "А": "699f99",
    "Л": "379999", "В": "e9e99e", "К": "9acaa9", "Н": "99f999",
    "И": "99bbd9", "У": "999712", "Ч": "999711", "№": "8da9bd",
    "6": "68e996", "2": "69124f", "4": "139f11",
  };

  function create(ctx) {
    function rect(x, y, width, height, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), width, height);
    }
    function label(text, x, y, color) {
      for (const char of text) {
        const glyph = lettering[char];
        if (glyph) {
          for (let row = 0; row < 6; row++) {
            const bits = parseInt(glyph[row], 16);
            for (let col = 0; col < 4; col++) {
              if (bits & (8 >> col)) rect(x + col, y + row, 1, 1, color);
            }
          }
        }
        x += char === " " ? 3 : 5;
      }
    }

    function shopper(x, feet, jacket, raised, direction) {
      ctx.save();
      ctx.translate(x, feet);
      ctx.scale(direction, 1);
      rect(-3,-12,6,7,jacket);
      rect(-2,-17,4,4,"#c39c82");
      rect(-3,-18,5,2,"#474449");
      rect(2,-15,1,1,"#aa8371");
      rect(-3,-6,2,6,"#353841");
      rect(1,-6,2,5,"#3c3d45");
      rect(1,-1,4,1,"#262d36");
      rect(3,-10,3,2,jacket);
      rect(5,raised ? -13 : -9,2,raised ? 4 : 3,"#b08a74");
      ctx.restore();
    }

    function door(x, y, tint) {
      rect(x,y,16,167-y,"#252f37");
      rect(x+2,y+2,12,162-y,tint);
      rect(x+4,y+4,1,159-y,"#84928b");
      rect(x+10,155,3,1,"#c2b391");
      rect(x+2,163,12,3,"#454d51");
      rect(x-2,167,20,2,"#646462");
    }

    function corner(time, dim, beat, commotion) {
      rect(9,120,104,49,"#715954");
      for (let y=130; y<167; y+=5) {
        for (let x=11+(y%2)*4; x<109; x+=10) rect(x,y,7,1,"#806760");
      }
      rect(8,122,71,12,"#402e39");
      rect(8,120,71,11,dim ? "#85575a" : "#a76060");
      label("У ДОМА",24,123,"#f1daba");
      rect(76,116,15,26,"#413742");
      rect(77,117,11,22,"#945955");
      rect(87,118,3,21,"#78494e");
      rect(79,124,7,6,"#e6c69a");
      rect(80,121,5,4,"#e6c69a");
      rect(82,126,2,4,"#9b625b");
      rect(13,135,56,27,"#2b3440");
      rect(16,138,50,21,dim ? "#525457" : "#786d61");
      for (let i=0; i<8; i++) {
        const gx=18+i*6;
        rect(gx,151-i%3,3,5+i%3,["#b99b77","#94766b","#93917d"][i%3]);
        rect(gx+1,149-i%3,1,2,"#bab09b");
      }
      rect(16,156,50,2,"#50484a");
      rect(43,137,2,24,"#35404a");
      rect(15,161,53,2,"#a08976");
      door(93,133,"#596866");
      shopper(75,168,"#717f7e",commotion>.3 && beat%2===0,-1);
      rect(65,160,4,7,"#a78a69");
    }

    function market(time, dim, beat, commotion) {
      rect(10,122,102,46,"#666b5d");
      rect(26,117,68,13,"#394641");
      rect(28,118,64,10,"#57735d");
      label("ЛАВКА № 6",39,120,"#e5dbb3");
      rect(20,133,82,27,dim ? "#565850" : "#726b59");
      shopper(74,162,"#b4a78a",beat%4===1 || (commotion>.5 && beat%2===0),-1);
      for (let i=0; i<12; i++) {
        const x=12+i*8;
        const stripe=i%2 ? "#7b8462" : "#c0ae86";
        const hem=commotion>.55 ? Math.round(Math.sin(time*7+i*.55)) : 0;
        rect(x+3,129,8,3,stripe);
        rect(x+1,132,8,3,stripe);
        rect(x,135,8,3,stripe);
        rect(x+1,138+hem,6,2,i%2 ? "#626e57" : "#9a8e72");
      }
      rect(14,139,2,28,"#626052");
      rect(103,139,2,28,"#585b50");
      for (let box=0; box<4; box++) {
        const x=18+box*21;
        rect(x,154,19,9,"#695343");
        const colors=["#b78359","#a56150","#8b985e","#bd9b63"];
        for (let n=0; n<6; n++) {
          const fx=x+1+(n%3)*5+(n>2?2:0), fy=153+Math.floor(n/3)*3+(n%2);
          rect(fx,fy,4,3,colors[box]);
          rect(fx+1,fy-1,2,1,"#728060");
        }
        rect(x,161,19,2,"#ad8f68");
        rect(x+2,164,2,4,"#5a4e44");
      }
      shopper(111,169,"#8b7477",commotion>.25 && beat%3===0,-1);
    }

    function night(time, dim, beat, commotion) {
      rect(9,121,108,47,"#434451");
      rect(7,119,111,3,"#696677");
      rect(11,124,94,12,"#272f40");
      label("ДО НОЧИ",25,127,dim ? "#ac9fa1" : "#e6bcba");
      rect(91,122,19,14,"#6c5263");
      label("24",96,126,"#ecd395");
      rect(14,138,67,23,"#262d39");
      rect(16,140,63,19,dim ? "#474d62" : "#657189");
      for (let shelf=0; shelf<2; shelf++) {
        for (let i=0; i<10; i++) {
          const x=18+i*6, y=145+shelf*7;
          rect(x+1,y-2,1,3,"#adb0a8");
          rect(x,y,3,4,["#a49f93","#988291","#79928a"][i%3]);
        }
        rect(16,149+shelf*7,63,1,"#575561");
      }
      const blind=commotion>.25 ? Math.round((3+Math.sin(time*5)*3)*commotion) : 0;
      for (let row=0; row<=blind; row++) rect(16,140+row*2,63,1,"#7c7783");
      rect(38,139,2,21,"#414855");
      rect(60,139,2,21,"#414855");
      door(87,138,"#555f72");
      rect(18,165,28,3,"#7f7168");
      rect(21,168,2,3,"#3b3c44");
      rect(42,168,2,3,"#3b3c44");
      shopper(56,170,"#72718a",beat%4===2,1);
      if (commotion>.35) shopper(73,169,"#877568",beat%2===0,-1);
    }

    const drawShop = [corner, market, night];
    function storefront(x, number, time, dim) {
      const index=((number%3)+3)%3;
      const beat=Math.floor((time-.2)/.625);
      const commotion=Math.min(1,Math.max(0,(time-9.17)/11));
      ctx.save();
      ctx.translate(Math.round(x),0);
      drawShop[index](time,dim,beat,commotion);
      if (commotion>.48) {
        const pace=13+commotion*8;
        const journey=((time-9.17)*pace+number*23)%162;
        if (journey>=0 && journey<96) {
          const cx=11+Math.floor(journey), stride=Math.floor(time*9)%2;
          rect(cx,162+stride,2,4,"#53505a");
          rect(cx+2,165,6,3,"#504e58");
          rect(cx+7,163,4,3,"#57525a");
          rect(cx+7,162,1,2,"#57525a");
          rect(cx+10,162,1,2,"#57525a");
          rect(cx+3-stride,168,1,2,"#45444e");
          rect(cx+7+stride,168,1,2,"#45444e");
        }
      }
      ctx.restore();
    }
    return { storefront };
  }
  root.CityShops={ create };
})(globalThis);
