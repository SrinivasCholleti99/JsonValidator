'use strict';
const Ajv=require('ajv'); const addFormats=require('ajv-formats');
function validator(schema){
  const ajv=new Ajv({allErrors:true,strict:false,validateFormats:true});addFormats(ajv);
  if(!schema || typeof schema!=='object' || Array.isArray(schema))throw Error('Schema must be a JSON object');
  if(JSON.stringify(schema).length>7500)throw Error('Schema is too large');
  const fn=ajv.compile(schema);
  return value=>({valid:!!fn(value),errors:(fn.errors||[]).map(e=>`${e.instancePath||'/'} ${e.message}`).slice(0,15)});
}
function inspect(text,validate){
  try{const data=JSON.parse(text);return {...validate(data),data};}
  catch(e){return {valid:false,errors:[`JSON syntax: ${e.message}`]};}
}
function frames(buffer,onFrame){buffer=buffer.replace(/\r\n/g,'\n');let at;while((at=buffer.indexOf('\n\n'))>=0){const frame=buffer.slice(0,at);buffer=buffer.slice(at+2);const d=frame.split('\n').filter(s=>s.startsWith('data:')).map(s=>s.slice(5).trimStart()).join('\n');if(d)onFrame(d);}return buffer;}
module.exports={validator,inspect,frames};
