'use strict';
const http=require('node:http');const fs=require('node:fs');const path=require('node:path');const {performance}=require('node:perf_hooks');
const {validator,inspect,frames}=require('./logic');
try{for(const line of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split(/\r?\n/)){const m=line.match(/^([A-Z_]+)=(.*)$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2].trim();}}catch{}
const MODEL=process.env.GEMINI_MODEL||'gemini-3.8-flash',PORT=Number(process.env.PORT||3000);
const send=(res,event,obj)=>{if(!res.destroyed&&!res.writableEnded)res.write(`event: ${event}\ndata: ${JSON.stringify(obj)}\n\n`);};
async function oneCall(source,schema,previousError,attempt,res,signal){
 const prompt=`You are a JSON repair-and-normalization engine. Return ONLY a single JSON value conforming to the supplied JSON Schema. Preserve meaning and values where possible, infer missing fields conservatively, never insert secrets. No Markdown fences or comments. Input (possibly malformed JSON):\n${source}\nTarget JSON Schema:\n${JSON.stringify(schema)}${previousError?`\nYour preceding response failed validation: ${previousError}. Correct all errors.`:''}`;
 const url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:streamGenerateContent?alt=sse`;
 const response=await fetch(url,{method:'POST',signal,headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:2048}})});
 if(!response.ok){let error=(await response.text()).slice(0,450);try{error=JSON.parse(error).error?.message||error;}catch{}throw Error(`Gemini HTTP ${response.status}: ${error}`);}
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',raw='',usage={},finish='',firstChunk=null;
 const onEvent=data=>{if(data==='[DONE]')return;let obj;try{obj=JSON.parse(data);}catch{return;}
   if(obj.error)throw Error(obj.error.message||'Gemini stream error');
   for(const part of obj.candidates?.[0]?.content?.parts||[]){if(typeof part.text==='string'&&!part.thought){firstChunk??=performance.now();raw+=part.text;send(res,'chunk',{attempt,text:part.text});}}
   if(obj.usageMetadata)usage=obj.usageMetadata;
   if(obj.candidates?.[0]?.finishReason)finish=obj.candidates[0].finishReason;
 };
 while(true){const {done,value}=await reader.read();if(done)break;buffer=frames(buffer+decoder.decode(value,{stream:true}),onEvent);}
 buffer=frames(buffer+decoder.decode()+'\n\n',onEvent);
 return {raw,usage,firstChunk,finish};
}
async function run(input,schema,res,signal){
 const started=performance.now();const check=validator(schema);const original=inspect(input,check);
 send(res,'input_validation',{valid:original.valid,errors:original.errors});
 let issue='',firstValid=false,usageIn=0,usageOut=0,firstSeen=null;
 for(let attempt=1;attempt<=2;attempt++){
  send(res,attempt===1?'start':'retry',{attempt,model:MODEL,...(attempt>1?{validation_error:issue}:{})});
  const r=await oneCall(input,schema,issue,attempt,res,signal);
  firstSeen??=r.firstChunk;
  usageIn+=Number(r.usage.promptTokenCount||0);
  usageOut+=Number(r.usage.candidatesTokenCount||0)+Number(r.usage.thoughtsTokenCount||0);
  const verified=inspect(r.raw,check);
  if(r.finish&&r.finish!=='STOP'){verified.valid=false;verified.errors.push('Gemini finish reason: '+r.finish);}
  if(attempt===1)firstValid=verified.valid;
  send(res,'validation',{attempt,valid:verified.valid,errors:verified.errors});
  const metrics={model:MODEL,attempts:attempt,success:verified.valid,first_attempt_valid:firstValid,latency_ms:Math.round(performance.now()-started),first_chunk_ms:firstSeen===null?null:Math.round(firstSeen-started),input_tokens:usageIn,output_tokens:usageOut,estimated_usd:(usageIn*.75+usageOut*3.75)/1e6};
  if(verified.valid){send(res,'complete',{value:verified.data,metrics});return;}
  issue=verified.errors.join('; ');
  if(attempt===2){send(res,'failed',{error:'Second response invalid: '+issue,metrics});return;}
 }
}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin||'';if(/^chrome-extension:\/\/[a-z]{32}$/.test(origin))res.setHeader('Access-Control-Allow-Origin',origin);
 res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
 if(req.url==='/health'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ok:true,model:MODEL,key_configured:!!process.env.GEMINI_API_KEY}));return;}
 if(req.method!=='POST'||req.url!=='/validate'){res.writeHead(404);res.end('Not found');return;}
 let body='';try{for await(const c of req){body+=c;if(body.length>25000)throw Error('Request too large');}}catch(e){res.writeHead(413);res.end(e.message);return;}
 let request;try{request=JSON.parse(body);if(typeof request.input!=='string'||request.input.length>6000)throw Error('Input must be text at most 6000 characters');validator(request.schema);}catch(e){res.writeHead(400);res.end('Bad request or schema: '+e.message);return;}
 res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache'});
 const ctrl=new AbortController();res.on('close',()=>ctrl.abort());
 try{if(!process.env.GEMINI_API_KEY||process.env.GEMINI_API_KEY.startsWith('REPLACE_'))throw Error('Configure a valid GEMINI_API_KEY in backend/.env');await run(request.input,request.schema,res,ctrl.signal);}catch(e){if(!ctrl.signal.aborted)send(res,'failed',{error:e.message});}res.end();
});
if(require.main===module)server.listen(PORT,'127.0.0.1',()=>console.log(`JSON Validator backend http://127.0.0.1:${PORT} (${MODEL})`));
module.exports={server,run};
