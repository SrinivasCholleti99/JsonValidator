const $=id=>document.getElementById(id);let result='';
const parseFrame=frame=>{let event='message',data='';for(const line of frame.split('\n')){if(line.startsWith('event:'))event=line.slice(6).trim();if(line.startsWith('data:'))data+=line.slice(5).trimStart();}return data?{event,payload:JSON.parse(data)}:null;};
$('run').onclick=async()=>{
 let schema;try{schema=JSON.parse($('schema').value);}catch(e){$('status').textContent='Schema syntax error: '+e.message;return;}
 $('run').disabled=true;$('copy').disabled=true;$('inputResult').textContent='Checking…';$('live').textContent='';$('final').textContent='No validated output';$('stats').textContent='Running…';$('status').textContent='Connecting…';result='';
 try{
  const response=await fetch('http://127.0.0.1:3000/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({input:$('input').value,schema})});
  if(!response.ok)throw Error((await response.text()).slice(0,500));
  const reader=response.body.getReader(),decoder=new TextDecoder();let buf='',stream='';
  const receive=frame=>{const item=parseFrame(frame);if(!item)return;const {event,payload}=item;
    if(event==='input_validation')$('inputResult').textContent=payload.valid?'Valid against schema':`Invalid input:\n${payload.errors.join('\n')}`;
    if(event==='start'||event==='retry'){stream='';$('live').textContent='';$('status').textContent=event==='retry'?`Validation failed. Retry once: ${payload.validation_error}`:'Streaming Gemini JSON…';}
    if(event==='chunk'){stream+=payload.text;$('live').textContent=stream;}
    if(event==='validation')$('status').textContent=payload.valid?'Model JSON validated ✓':`Invalid model JSON: ${payload.errors.join('; ')}`;
    if(event==='complete'){result=JSON.stringify(payload.value,null,2);$('final').textContent=result;$('copy').disabled=false;$('stats').textContent=JSON.stringify(payload.metrics,null,2);$('status').textContent='Success: validated JSON returned';}
    if(event==='failed'){$('status').textContent='Failure: '+payload.error;$('stats').textContent=JSON.stringify(payload.metrics||{},null,2);}
  };
  while(true){const {done,value}=await reader.read();if(done)break;buf=(buf+decoder.decode(value,{stream:true})).replace(/\r\n/g,'\n');let i;while((i=buf.indexOf('\n\n'))>=0){receive(buf.slice(0,i));buf=buf.slice(i+2);}}
  if(buf.trim())receive(buf);
 }catch(e){$('status').textContent='Error: '+e.message+' (ensure backend is running)';}
 finally{$('run').disabled=false;}
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(result);$('status').textContent='Copied validated JSON';}catch(e){$('status').textContent='Clipboard error: '+e.message;}};
