export function parseCsv(text){
 const rows=[];
 let row=[],field='',quoted=false,closed=false;
 const source=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<source.length;i++){
  const char=source[i];
  if(quoted){
   if(char==='"'&&source[i+1]==='"'){field+='"';i++;}
   else if(char==='"'){quoted=false;closed=true;}
   else field+=char;
  }else if(char===','||char==='\n'){
   row.push(field);field='';closed=false;
   if(char==='\n'){rows.push(row);row=[];}
  }else if(char==='"'&&!field&&!closed)quoted=true;
  else if(closed||char==='"')throw Error('CSVの引用符を確認してください。');
  else field+=char;
 }
 if(quoted)throw Error('CSVの引用符が閉じていません。');
 if(row.length||field||closed)rows.push([...row,field]);
 return rows;
}
export function encodeCsv(rows){
 return '\uFEFF'+rows.map(row=>row.map(value=>{
  let cell=String(value??'');
  if(typeof value==='string'&&/^(\s*[=+@-]|[\t\r\n])/.test(cell))cell="'"+cell;
  return '"'+cell.replaceAll('"','""')+'"';
 }).join(',')).join('\r\n');
}
export function saveFile(filename,text,type='text/csv;charset=utf-8'){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([text],{type}));
 link.download=filename;link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
